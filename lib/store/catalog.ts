import "server-only";

import { PDP_QUERY, PLP_QUERY } from "@/lib/graphql/operations";

import { toProductCard, uniqueByProduct, type ProductCardView, type RawProductCard } from "./product";
import { gqlPublic } from "./public";

export type Facet =
  | { __typename: "StoreFacetBoolean"; key: string; label: string; values: { value: string; label: string; selected: boolean; quantity: number | null }[] }
  | { __typename: "StoreFacetRange"; key: string; label: string; min: { selected: number; absolute: number }; max: { selected: number; absolute: number } };

export interface SearchResult {
  products: ProductCardView[];
  total: number;
  hasNextPage: boolean;
  facets: Facet[];
}

export type Sort = "score_desc" | "price_asc" | "price_desc" | "orders_desc" | "name_asc" | "name_desc" | "release_desc" | "discount_desc";

/** "/women/footwear" → [{category-1: women}, {category-2: footwear}] */
export function categoryFacets(path: string[]): { key: string; value: string }[] {
  return path.map((value, i) => ({ key: `category-${i + 1}`, value }));
}

export async function searchProducts(opts: {
  categoryPath?: string[];
  term?: string;
  facets?: { key: string; value: string }[];
  sort?: Sort;
  first?: number;
  page?: number;
}): Promise<SearchResult> {
  const first = opts.first ?? 24;
  const page = Math.max(1, opts.page ?? 1);
  const data = await gqlPublic<{
    search: {
      products: { pageInfo: { totalCount: number; hasNextPage: boolean }; edges: { node: RawProductCard }[] };
      facets: Facet[];
    };
  }>(PLP_QUERY, {
    first,
    after: page > 1 ? String((page - 1) * first - 1) : undefined,
    sort: opts.sort ?? "score_desc",
    term: opts.term ?? "",
    selectedFacets: [...categoryFacets(opts.categoryPath ?? []), ...(opts.facets ?? [])],
  });
  const s = data.search;
  return {
    products: uniqueByProduct(s.products.edges.map((e) => toProductCard(e.node))),
    total: s.products.pageInfo.totalCount,
    hasNextPage: s.products.pageInfo.hasNextPage,
    facets: s.facets,
  };
}

export interface PdpData {
  id: string;
  sku: string;
  slug: string;
  name: string;
  gtin: string;
  description: string;
  brand: { name: string };
  unitMultiplier: number | null;
  breadcrumbList: { itemListElement: { name: string; item: string; position: number }[] };
  image: { url: string; alternateName: string }[];
  seo: { title: string; description: string; canonical: string };
  offers: { lowPrice: number; highPrice: number; offers: { price: number; listPrice: number; availability: string; quantity: number; seller: { identifier: string } }[] };
  isVariantOf: {
    productGroupID: string;
    name: string;
    skuVariants: { activeVariations: unknown; slugsMap: Record<string, string> | null; availableVariations: Record<string, { value: string; label: string; src?: string; alt?: string }[]> | null } | null;
  };
  properties: { name: string; values: string[] }[];
  referenceId: { Key: string; Value: string }[];
  items: {
    itemId: string;
    name: string;
    ean: string | null;
    unitMultiplier: number;
    referenceId: { Key: string; Value: string }[];
    variations: { name: string; values: string[] }[];
    images: { imageUrl: string; imageText: string }[];
    sellers: { sellerId: string; sellerName: string; sellerDefault: boolean; commertialOffer: { Price: number; ListPrice: number; AvailableQuantity: number } }[];
  }[];
}

export async function getProduct(slug: string): Promise<PdpData | null> {
  try {
    const data = await gqlPublic<{ product: PdpData | null }>(PDP_QUERY, { slug });
    return data.product;
  } catch (err) {
    if (/not found|no product/i.test((err as Error).message)) return null;
    throw err;
  }
}
