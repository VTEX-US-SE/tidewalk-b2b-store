import "server-only";
import { priceCart } from "./commerce";
import type { Quote } from "./domain/types";
import { world } from "./mock/world";
import { buyerContext } from "./session";

/** Prices a quote in its own organization's context (contract, price list), whoever is looking at it. */
export async function buyerContextForQuote(q: Quote, discountPct = q.discountPct) {
  const buyer = world().users.find((u) => u.organizationId === q.organizationId && u.orgUnitId === q.orgUnitId) ??
    world().users.find((u) => u.organizationId === q.organizationId);
  if (!buyer) return null;
  const ctx = buyerContext(buyer, q.orgUnitId);
  if (!ctx) return null;
  return { ctx, ...(await priceCart(ctx, q.lines, discountPct)) };
}
