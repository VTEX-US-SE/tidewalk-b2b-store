import "server-only";
import { priceCart } from "./commerce";
import type { Quote } from "./domain/types";
import { users } from "./mock/seed";
import { buyerContext } from "./session";

/** Prices a quote in its own organization's context (contract, price list), whoever is looking at it. */
export async function buyerContextForQuote(q: Quote, discountPct = q.discountPct) {
  const buyer = users.find((u) => u.organizationId === q.organizationId && u.orgUnitId === q.orgUnitId) ??
    users.find((u) => u.organizationId === q.organizationId);
  if (!buyer) return null;
  const ctx = buyerContext(buyer, q.orgUnitId);
  if (!ctx) return null;
  return { ctx, ...(await priceCart(ctx, q.lines, discountPct)) };
}
