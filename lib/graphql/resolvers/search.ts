import "server-only";

import { BadRequestError } from "@faststore/api";

import { getShopperToken } from "@/lib/vtex/cookies";
import { getVtexConfig } from "@/lib/vtex/config";
import { searchExtras, type CategoryNode } from "@/lib/vtex/clients/search";

import { safe, type Ctx } from "./helpers";

// Search helpers for home / PLP / PDP that FastStore's core schema lacks.
// Product listing and details use the native `search`, `product`, `products`
// and `collection` queries (Intelligent Search via @faststore/api).

/** Forward the shopper's cookies when logged in (segment = contract assortment/prices). */
function auth(ctx: Ctx) {
  const cookieHeader = ctx.headers?.cookie ?? "";
  const token = getShopperToken(cookieHeader, getVtexConfig().account);
  return cookieHeader ? ({ kind: "shopper", cookieHeader, token } as const) : ({ kind: "none" } as const);
}

function mapCategory(node: CategoryNode): {
  id: string;
  name: string;
  url: string;
  slug: string;
  children: ReturnType<typeof mapCategory>[];
} {
  let slug = "/";
  try {
    slug = new URL(node.url).pathname;
  } catch {
    slug = node.url?.startsWith("/") ? node.url : "/";
  }
  return {
    id: String(node.id),
    name: node.name,
    url: node.url,
    slug,
    children: (node.children ?? []).map(mapCategory),
  };
}

export const searchResolvers = {
  Query: {
    categoryTree: safe<{ levels?: number | null }, unknown>("categoryTree", async (_r, { levels }, ctx) =>
      ((await searchExtras.categoryTree(auth(ctx), levels ?? 3)) ?? []).map(mapCategory),
    ),
    topSearches: safe("topSearches", async (_r, _a, ctx: Ctx) =>
      ((await searchExtras.topSearches(auth(ctx)))?.searches ?? []).map((s) => ({ term: s.term, count: s.count ?? null })),
    ),
    autocomplete: safe<{ term: string }, unknown>("autocomplete", async (_r, { term }, ctx) => {
      const q = String(term ?? "").trim().slice(0, 100);
      if (!q) return [];
      return ((await searchExtras.autocomplete(auth(ctx), q))?.searches ?? []).map((s) => ({
        term: s.term,
        count: s.count ?? null,
      }));
    }),
    crossSellingProductIds: safe<{ productId: string; kind?: string | null }, string[]>(
      "crossSellingProductIds",
      async (_r, { productId, kind }, ctx) => {
        if (!/^\d{1,18}$/.test(productId)) throw new BadRequestError("Invalid product id");
        const list = await searchExtras.crossSelling(
          auth(ctx),
          productId,
          (kind ?? "whoboughtalsobought") as Parameters<typeof searchExtras.crossSelling>[2],
        );
        return (list ?? []).map((p) => String(p.productId)).slice(0, 24);
      },
    ),
  },
};
