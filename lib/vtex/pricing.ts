import "server-only";
import { apiVtexHost, vtexGet, type VtexConfig } from "./http";

// Pricing API: GET /pricing/prices/{itemId}/fixed/{priceTableId}
// Doc: https://developers.vtex.com/docs/api-reference/pricing-api#get-/pricing/prices/-itemId-/fixed/-priceTableId-
// Fixed prices carry `minQuantity`, which is how VTEX models volume tiers.
// Concept: https://help.vtex.com/en/docs/tracks/fixed-price-concept-definition
// Host: api.vtex.com/{account} per the Pricing API reference (not exercised in this build; confirm on the demo account).

export interface FixedPrice {
  tradePolicyId: string;
  value: number;
  listPrice: number | null;
  minQuantity: number;
}

export async function getFixedPrices(cfg: VtexConfig, skuId: string, priceTableId: string): Promise<FixedPrice[]> {
  const res = await vtexGet<FixedPrice[] | null>(
    cfg,
    `${apiVtexHost(cfg)}/pricing/prices/${encodeURIComponent(skuId)}/fixed/${encodeURIComponent(priceTableId)}`,
  );
  return res ?? [];
}
