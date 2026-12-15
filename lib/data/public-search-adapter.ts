import "server-only";
import type { Product } from "../domain/types";
import { publicProductSearch } from "../vtex/search";
import { mockAdapter } from "./mock-adapter";
import type { CatalogQuery, DataPort } from "./port";

/**
 * Used when VTEX_ACCOUNT is set without an app key/token. Search ranking comes
 * from the account's public Intelligent Search; the products shown (B2B prices,
 * contract scope, size runs) stay the local ones, matched by product slug
 * (VTEX linkText = the dump's LinkId) or product reference. When the account
 * answers empty or unreachable (e.g. while the catalog load runs), the local
 * catalog answers alone. Read-only: GET only, no credentials.
 */
export function createPublicSearchAdapter(site: { account: string; environment: string; locale: string }): DataPort {
  async function ranked(q: CatalogQuery, local: Product[]) {
    const res = await publicProductSearch(site, { query: q.query?.trim() || undefined });
    const index = new Map<string, Product>();
    for (const p of local) index.set(p.id.toLowerCase(), p);
    const out: Product[] = [];
    const seen = new Set<string>();
    for (const hit of res.products) {
      const p = index.get(hit.linkText?.toLowerCase()) ?? (hit.productReference ? index.get(hit.productReference.toLowerCase()) : undefined);
      if (p && !seen.has(p.id)) {
        seen.add(p.id);
        out.push(p);
      }
    }
    return { out, seen, total: res.products.length };
  }

  return {
    ...mockAdapter,
    source: "vtex-public",
    async searchProducts(q) {
      const local = await mockAdapter.searchProducts(q);
      try {
        // Rank within the buyer's own scope: the local list already applies contract and category.
        const scope = q.query ? (await mockAdapter.searchProducts({ ...q, query: undefined })).products : local.products;
        const { out, seen, total } = await ranked(q, scope);
        if (!out.length) {
          return { ...local, error: total ? `Intelligent Search (${site.account}) matched no local products` : `Intelligent Search (${site.account}) answered empty; showing the local catalog` };
        }
        // A text query shows only IS hits; browsing keeps IS order first, then the rest.
        const products = q.query ? out : [...out, ...local.products.filter((p) => !seen.has(p.id))];
        return { products, source: "vtex-public" };
      } catch (e) {
        return { ...local, error: `Intelligent Search (${site.account}) unreachable: ${(e as Error).message}` };
      }
    },
  };
}
