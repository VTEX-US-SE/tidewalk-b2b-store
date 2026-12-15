import "server-only";

import { vtexFetch, VtexHttpError } from "../fetch";

// Pricing API v2 fixed prices, used to show the contract's volume tiers
// ("48+ pairs at $9.03") on PLP/PDP. In VTEX, B2B tier pricing is modelled as
// fixed prices with `minQuantity` per price table; each contract (CL) lists the
// price tables it may use in `priceTables`.
// https://developers.vtex.com/docs/api-reference/pricing-api#get-/pricing/prices/-itemId-/fixed/-priceTableId-
//
// App key is required (shopper tokens cannot read the Pricing API). Callers must
// only pass price tables taken from the shopper's own contract.

/** Volume tier: unit price (cents) from a minimum quantity. */
export interface PriceTier {
  minQuantity: number;
  unitPrice: number;
}

export interface FixedPrice {
  tradePolicyId: string;
  value: number;
  listPrice: number | null;
  minQuantity: number;
  dateRange?: { from?: string; to?: string } | null;
}

export async function fixedPrices(skuId: string, priceTableId: string): Promise<FixedPrice[]> {
  try {
    const res = await vtexFetch<FixedPrice[]>({
      base: "pricing",
      path: `/pricing/prices/${encodeURIComponent(skuId)}/fixed/${encodeURIComponent(priceTableId)}`,
      auth: { kind: "appKey" },
    });
    return Array.isArray(res) ? res : [];
  } catch (err) {
    // 404: no fixed price for this SKU in this table — a normal state.
    if (err instanceof VtexHttpError && err.status === 404) return [];
    throw err;
  }
}

/**
 * Turns fixed prices into the domain's tier ladder (unit price in cents),
 * keeping only prices valid `now` and, per minQuantity, the lowest value.
 */
export function toPriceTiers(prices: FixedPrice[], now = new Date()): PriceTier[] {
  const best = new Map<number, number>();
  for (const p of prices) {
    if (!(p.value >= 0) || !(p.minQuantity >= 1)) continue;
    const from = p.dateRange?.from ? new Date(p.dateRange.from) : null;
    const to = p.dateRange?.to ? new Date(p.dateRange.to) : null;
    if ((from && from > now) || (to && to < now)) continue;
    const cents = Math.round(p.value * 100);
    const prev = best.get(p.minQuantity);
    if (prev === undefined || cents < prev) best.set(p.minQuantity, cents);
  }
  return [...best.entries()]
    .sort(([a], [b]) => a - b)
    .map(([minQuantity, unitPrice]) => ({ minQuantity, unitPrice }));
}
