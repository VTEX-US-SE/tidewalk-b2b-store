import "server-only";
import type { Product } from "../domain/types";
import { publicProductSearch } from "../vtex/search";
import { mapIsProduct } from "./is-mapping";
import type { CatalogQuery, DataPort } from "./port";

export interface StoreSite {
  account: string;
  environment: string;
  locale: string;
}

export function storeSite(): StoreSite | null {
  const account = process.env.VTEX_ACCOUNT?.trim();
  if (!account) return null;
  return {
    account,
    environment: process.env.VTEX_ENVIRONMENT?.trim() || "vtexcommercestable",
    locale: process.env.VTEX_LOCALE?.trim() || "en-US",
  };
}

let all: { at: number; products: Product[] } | null = null;

/** Every product the store shows, page by page (50 per page), cached for 60 seconds. */
async function allProducts(site: StoreSite): Promise<Product[]> {
  if (all && Date.now() - all.at < 60_000) return all.products;
  const out: Product[] = [];
  for (let page = 1; page <= 20; page++) {
    const res = await publicProductSearch(site, { count: 50, page });
    out.push(...res.products.map(mapIsProduct));
    if (res.products.length < 50 || out.length >= res.recordsFiltered) break;
  }
  all = { at: Date.now(), products: out };
  return out;
}

function inCategory(p: Product, category?: string) {
  if (!category) return true;
  const c = category.toLowerCase();
  return [p.category, p.subcategory, p.department].some((x) => x?.toLowerCase() === c);
}

/**
 * Products, search and PDP from the account's public Intelligent Search
 * (GET, no credentials). Prices and images are VTEX's. Contract scope and
 * per-customer prices come from the BFF when it is connected.
 */
export function createIsAdapter(site: StoreSite): DataPort {
  return {
    source: "vtex-public",
    async searchProducts(q: CatalogQuery) {
      try {
        const term = q.query?.trim();
        const products = term
          ? (await publicProductSearch(site, { query: term, count: 50 })).products.map(mapIsProduct)
          : await allProducts(site);
        return { products: products.filter((p) => inCategory(p, q.category)), source: "vtex-public" };
      } catch (e) {
        return { products: [], source: "vtex-public", error: `Intelligent Search (${site.account}) unreachable: ${(e as Error).message}` };
      }
    },
    async getProduct(id) {
      try {
        return { product: (await allProducts(site)).find((p) => p.id === id) ?? null, source: "vtex-public" };
      } catch (e) {
        return { product: null, source: "vtex-public", error: `Intelligent Search (${site.account}) unreachable: ${(e as Error).message}` };
      }
    },
    async listPlatformOrders() {
      return { orders: [], source: "vtex-public" };
    },
    async listPlatformOrgUnits() {
      return { units: null, source: "vtex-public" };
    },
  };
}

/** Used when VTEX_ACCOUNT is not set: no catalog to show. */
export const noCatalogAdapter: DataPort = {
  source: "mock",
  async searchProducts() {
    return { products: [], source: "mock", error: "Set VTEX_ACCOUNT to load the catalog from VTEX Intelligent Search." };
  },
  async getProduct() {
    return { product: null, source: "mock", error: "Set VTEX_ACCOUNT to load the catalog from VTEX Intelligent Search." };
  },
  async listPlatformOrders() {
    return { orders: [], source: "mock" };
  },
  async listPlatformOrgUnits() {
    return { units: null, source: "mock" };
  },
};
