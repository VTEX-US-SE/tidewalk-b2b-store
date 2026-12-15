import type { OrgUnit } from "./types";

export type ApprovalDecision =
  | { outcome: "auto-approved"; reasons: [] }
  | { outcome: "pending-approval"; reasons: string[] };

export interface ApprovalInput {
  /** Order total after discounts, in cents. */
  total: number;
  /** Effective discount percent versus list (tier) prices. */
  discountPct: number;
}

/**
 * Local mirror of a VTEX Buying Policy with `effectType: 2` (sequential
 * workflow): when an expression is true the order waits for manual approval.
 * Limits are inclusive: an order exactly at the limit passes.
 */
export function evaluateApproval(
  input: ApprovalInput,
  unit: Pick<OrgUnit, "approvalLimit" | "discountLimitPct">,
): ApprovalDecision {
  const reasons: string[] = [];
  if (input.total > unit.approvalLimit) {
    reasons.push(`Order total ${usd(input.total)} exceeds the unit limit of ${usd(unit.approvalLimit)}`);
  }
  if (input.discountPct > unit.discountLimitPct) {
    reasons.push(`Discount ${input.discountPct.toFixed(1)}% exceeds the ${unit.discountLimitPct}% discount limit`);
  }
  return reasons.length === 0 ? { outcome: "auto-approved", reasons: [] } : { outcome: "pending-approval", reasons };
}

/** Effective discount percent of a priced order versus list prices. */
export function effectiveDiscountPct(subtotal: number, total: number): number {
  if (subtotal <= 0) return 0;
  return Math.round(((subtotal - total) / subtotal) * 1000) / 10;
}

function usd(cents: number) {
  return `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
