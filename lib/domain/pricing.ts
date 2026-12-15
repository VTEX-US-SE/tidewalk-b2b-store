import type { CartLine, PriceTier, PricedLine, Product } from "./types";

/** Sorts tiers ascending by minimum quantity and drops invalid ones. */
export function normalizeTiers(tiers: PriceTier[]): PriceTier[] {
  return tiers
    .filter((t) => t.minQuantity >= 1 && t.unitPrice >= 0)
    .sort((a, b) => a.minQuantity - b.minQuantity);
}

/**
 * Returns the tier that applies to a quantity: the one with the highest
 * minimum quantity that the quantity reaches. Mirrors VTEX fixed prices with
 * `minQuantity` (the highest reached threshold wins).
 */
export function tierFor(tiers: PriceTier[], quantity: number): PriceTier | null {
  const sorted = normalizeTiers(tiers);
  let match: PriceTier | null = null;
  for (const tier of sorted) {
    if (quantity >= tier.minQuantity) match = tier;
  }
  return match;
}

/** Unit price for a quantity; falls back to the lowest tier when quantity is below every threshold. */
export function unitPriceFor(tiers: PriceTier[], quantity: number): number {
  const sorted = normalizeTiers(tiers);
  if (sorted.length === 0) throw new Error("No price tiers");
  return (tierFor(sorted, quantity) ?? sorted[0]).unitPrice;
}

/** Next tier above the current quantity, to nudge buyers ("add 12 more to save 5%"). */
export function nextTier(tiers: PriceTier[], quantity: number): { tier: PriceTier; missing: number } | null {
  const next = normalizeTiers(tiers).find((t) => t.minQuantity > quantity);
  return next ? { tier: next, missing: next.minQuantity - quantity } : null;
}

/** Percent saved by a tier versus the base (first) tier, rounded to one decimal. */
export function tierSavingsPct(tiers: PriceTier[], tier: PriceTier): number {
  const base = normalizeTiers(tiers)[0];
  if (!base || base.unitPrice === 0) return 0;
  return Math.round(((base.unitPrice - tier.unitPrice) / base.unitPrice) * 1000) / 10;
}

/**
 * Prices cart lines. Volume tiers are computed per product (all sizes of a
 * style count toward the tier), which is how wholesale size runs are sold.
 */
export function priceLines(
  lines: CartLine[],
  products: Map<string, Product>,
  priceListId: string,
  discountPct = 0,
): PricedLine[] {
  const qtyByProduct = new Map<string, number>();
  for (const l of lines) qtyByProduct.set(l.productId, (qtyByProduct.get(l.productId) ?? 0) + l.quantity);

  return lines.flatMap((line) => {
    const product = products.get(line.productId);
    if (!product) return [];
    const tiers = product.prices[priceListId] ?? [];
    if (tiers.length === 0) return [];
    const sorted = normalizeTiers(tiers);
    const styleQty = qtyByProduct.get(line.productId) ?? line.quantity;
    const tier = tierFor(sorted, styleQty) ?? sorted[0];
    const unitPrice = Math.round(tier.unitPrice * (1 - discountPct / 100));
    const sku = product.skus.find((s) => s.id === line.skuId);
    return [
      {
        ...line,
        productName: product.name,
        size: sku ? (sku.color ? `${sku.color}, ${sku.size}` : sku.size) : line.skuId,
        listUnitPrice: sorted[0].unitPrice,
        unitPrice,
        discountPct,
        total: unitPrice * line.quantity,
        tierMinQuantity: tier.minQuantity,
      },
    ];
  });
}

export function totals(lines: PricedLine[]) {
  const subtotal = lines.reduce((s, l) => s + l.listUnitPrice * l.quantity, 0);
  const total = lines.reduce((s, l) => s + l.total, 0);
  return { subtotal, discountTotal: subtotal - total, total };
}

export function formatUsd(cents: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
}
