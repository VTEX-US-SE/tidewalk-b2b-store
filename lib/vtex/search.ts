import "server-only";
import { accountHost, vtexGet, type VtexConfig } from "./http";

// Intelligent Search API v1: GET /api/intelligent-search/v1/product-search/{facets}
// Doc: https://developers.vtex.com/docs/api-reference/intelligent-search-api-v1#get-/product-search/-facets-
// v1 does not read the segment cookie: locale and sc (trade policy) are passed explicitly.
// Migration guide: https://developers.vtex.com/docs/guides/migrating-to-intelligent-search-api-v1

export interface IsCommertialOffer {
  Price: number;
  ListPrice: number;
  AvailableQuantity: number;
}

export interface IsItem {
  itemId: string;
  name: string;
  referenceId?: { Key: string; Value: string }[];
  variations?: { name: string; values: string[] }[];
  sellers: { sellerId: string; commertialOffer: IsCommertialOffer }[];
}

export interface IsProduct {
  productId: string;
  productName: string;
  description?: string;
  categories?: string[];
  productClusters?: Record<string, string>;
  items: IsItem[];
}

export interface IsSearchResponse {
  products: IsProduct[];
  recordsFiltered: number;
}

export async function searchProducts(
  cfg: VtexConfig,
  opts: { query?: string; facets?: string; tradePolicy?: string; count?: number },
): Promise<IsSearchResponse> {
  const facets = opts.facets ? `/${opts.facets}` : "";
  const params = new URLSearchParams({
    locale: cfg.locale,
    sc: opts.tradePolicy ?? cfg.salesChannel,
    count: String(opts.count ?? 24),
    page: "1",
  });
  if (opts.query) params.set("query", opts.query);
  return vtexGet<IsSearchResponse>(
    cfg,
    `${accountHost(cfg)}/api/intelligent-search/v1/product-search${facets}?${params}`,
  );
}

// Public storefront route of Intelligent Search, served by the vtex.intelligent-search-api
// app through the account host. No app key/token: it answers what the store shows anonymously.
// GET https://{account}.{environment}.com.br/api/io/_v/api/intelligent-search/product_search/{facets}?query=&locale=&count=&page=
// Doc: https://developers.vtex.com/docs/guides/intelligent-search-api (headless storefronts)
export interface PublicIsProduct {
  productId: string;
  productName: string;
  linkText: string;
  productReference?: string;
  items: { itemId: string; sellers: { commertialOffer: { AvailableQuantity: number } }[] }[];
}

export async function publicProductSearch(
  site: { account: string; environment: string; locale: string },
  opts: { query?: string; facets?: string; count?: number; timeoutMs?: number },
): Promise<{ products: PublicIsProduct[]; recordsFiltered: number }> {
  const facets = opts.facets ? `/${opts.facets}` : "/";
  const params = new URLSearchParams({ locale: site.locale, count: String(opts.count ?? 50), page: "1" });
  if (opts.query) params.set("query", opts.query);
  const url = `https://${site.account}.${site.environment}.com.br/api/io/_v/api/intelligent-search/product_search${facets}?${params}`;
  const res = await fetch(url, { method: "GET", cache: "no-store", signal: AbortSignal.timeout(opts.timeoutMs ?? 5000) });
  if (!res.ok) throw new Error(`Intelligent Search answered ${res.status}`);
  const body = (await res.json()) as { products?: PublicIsProduct[]; recordsFiltered?: number };
  return { products: body.products ?? [], recordsFiltered: body.recordsFiltered ?? 0 };
}
