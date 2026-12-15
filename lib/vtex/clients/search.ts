import "server-only";

import { getVtexConfig } from "../config";
import { vtexFetch, type VtexAuth } from "../fetch";

// Intelligent Search & catalog helpers that FastStore's core schema does not
// expose. Product search, PDP and PLP facets themselves come from
// `@faststore/api` (`search`, `product`, `collection`), which wraps the same
// Intelligent Search endpoints listed in the VTEX Headless HTTP collection.
//
// Calls forward the shopper's cookies when available: the `vtex_segment` cookie
// carries the contract's price tables / assortment, so B2B buyers only see what
// their contract allows.

type Auth = Extract<VtexAuth, { kind: "shopper" }> | { kind: "none" };

const IS = "/_v/api/intelligent-search";
const locale = () => getVtexConfig().locale;

export interface CategoryNode {
  id: number;
  name: string;
  url: string;
  hasChildren: boolean;
  children: CategoryNode[];
}

export interface SearchSuggestionTerm {
  term: string;
  count?: number;
}

export interface SearchBanner {
  id: string;
  name: string;
  area?: string;
  html: string;
}

export const searchExtras = {
  categoryTree: (auth: Auth, levels = 3) =>
    vtexFetch<CategoryNode[]>({
      base: "commerce",
      path: `/api/catalog_system/pub/category/tree/${Math.min(Math.max(levels, 1), 5)}`,
      query: { sc: getVtexConfig().salesChannel },
      auth,
    }),
  topSearches: (auth: Auth) =>
    vtexFetch<{ searches: SearchSuggestionTerm[] }>({ base: "myvtex", path: `${IS}/top_searches`, query: { locale: locale() }, auth }),
  autocomplete: (auth: Auth, query: string) =>
    vtexFetch<{ searches: SearchSuggestionTerm[] }>({
      base: "myvtex",
      path: `${IS}/autocomplete_suggestions`,
      query: { query, locale: locale() },
      auth,
    }),
  correction: (auth: Auth, query: string) =>
    vtexFetch<{ correction?: { text: string; misspelled: boolean; correction: boolean } }>({
      base: "myvtex",
      path: `${IS}/correction_search`,
      query: { query, locale: locale() },
      auth,
    }),
  banners: (auth: Auth, query: string) =>
    vtexFetch<{ banners: SearchBanner[] }>({ base: "myvtex", path: `${IS}/banners/`, query: { query, locale: locale() }, auth }),
  /** PDP cross-selling. Returns legacy catalog products; we only use their productIds. */
  crossSelling: (
    auth: Auth,
    productId: string,
    kind: "whoboughtalsobought" | "whosawalsobought" | "whosawalsosaw" | "accessories" | "similars" | "suggestions",
  ) =>
    vtexFetch<{ productId: string }[]>({
      base: "commerce",
      path: `/api/catalog_system/pub/products/crossselling/${kind}/${encodeURIComponent(productId)}`,
      auth,
    }),
};
