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
