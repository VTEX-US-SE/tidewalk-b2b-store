import { normalizeTiers } from "@/lib/domain/pricing";
import type { PriceTier, Product } from "@/lib/domain/types";

/** Volume tiers of a product on the buyer's price list, lowest quantity first. */
export function tiersOf(p: Product, priceListId: string): PriceTier[] {
  const list = p.prices[priceListId] ?? p.prices.default ?? Object.values(p.prices)[0] ?? [];
  return normalizeTiers(list).filter((t) => t.unitPrice > 0);
}

/** Net unit price at the first tier (1+ pairs), in cents. */
export function netOf(p: Product, priceListId: string): number {
  return tiersOf(p, priceListId)[0]?.unitPrice ?? 0;
}

/** Main image of the product, or of one color. */
export function imageOf(p: Product, color?: string): string | undefined {
  const skus = color ? p.skus.filter((k) => k.color === color) : p.skus;
  return skus.find((k) => k.images?.length)?.images?.[0] ?? p.skus.find((k) => k.images?.length)?.images?.[0];
}

/** Every distinct image of a color, main first. */
export function galleryOf(p: Product, color?: string): string[] {
  const skus = color ? p.skus.filter((k) => k.color === color) : p.skus;
  return [...new Set(skus.flatMap((k) => k.images ?? []))];
}

export function stockAt(p: Product, dc: "east" | "west"): number {
  return p.skus.reduce((n, k) => n + k.stock[dc], 0);
}

const NAMED: [RegExp, string][] = [
  [/black|graphite|smoke/i, "#1f1f1f"],
  [/white|ice/i, "#f4f4f2"],
  [/navy|marine|indigo/i, "#1f2f5c"],
  [/blue|turquoise|water/i, "#3d7fc1"],
  [/green|olive|lime|matcha|pantanal/i, "#6f8f3d"],
  [/pink|rose|blossom|macaron|fever|flux|glow/i, "#e7a4b4"],
  [/red|ruby|amaranth/i, "#c23a32"],
  [/coral|peach/i, "#ee8a6f"],
  [/orange|citrus|sunset|rust/i, "#e07a2e"],
  [/yellow|caja|buttercream|golden|gold/i, "#f0c94a"],
  [/purple|lilac|lavender|fantasy/i, "#8b6bb8"],
  [/brown|clay|canyon/i, "#7b4f35"],
  [/beige|oat|sand|stone/i, "#d9cbb3"],
  [/gray|grey|steel/i, "#9a9ea3"],
];

/** A swatch color for a color name; a neutral when the name is unknown. */
export function swatchOf(color: string): string {
  if (/multi/i.test(color)) return "conic-gradient(#e07a2e, #f0c94a, #6f8f3d, #3d7fc1, #8b6bb8, #e07a2e)";
  return NAMED.find(([re]) => re.test(color))?.[1] ?? "#cfcac2";
}

export function pct(part: number, whole: number) {
  return whole ? Math.round((1 - part / whole) * 100) : 0;
}
