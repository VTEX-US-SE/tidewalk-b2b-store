import type { ApproverRole, OrgUnit } from "./types";

export type ApprovalDecision =
  | { outcome: "auto-approved"; reasons: []; approverRoles: [] }
  | { outcome: "pending-approval"; reasons: string[]; approverRoles: ApproverRole[] };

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
  const approverRoles: ApproverRole[] = [];
  // Rule ap-order-value: worked by the buyer organization's approver.
  if (input.total > unit.approvalLimit) {
    reasons.push(`Order total ${usd(input.total)} is over the ${usd(unit.approvalLimit)} order limit`);
    approverRoles.push("org-approver");
  }
  // Rule ap-discount: worked by Tidewalk's sales admin.
  if (input.discountPct > unit.discountLimitPct) {
    reasons.push(`Discount ${input.discountPct.toFixed(1)}% is over the ${unit.discountLimitPct}% discount limit`);
    approverRoles.push("sales-admin");
  }
  return reasons.length === 0
    ? { outcome: "auto-approved", reasons: [], approverRoles: [] }
    : { outcome: "pending-approval", reasons, approverRoles };
}

/** Effective discount percent of a priced order versus list prices. */
export function effectiveDiscountPct(subtotal: number, total: number): number {
  if (subtotal <= 0) return 0;
  return Math.round(((subtotal - total) / subtotal) * 1000) / 10;
}

function usd(cents: number) {
  return `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** The step an order waits on (sequential workflow), or null when none is left. */
export function pendingStep(approval: { approverRoles?: ApproverRole[]; approvedRoles?: ApproverRole[] } | undefined): ApproverRole | null {
  const steps = approval?.approverRoles?.length ? approval.approverRoles : (["org-approver"] as ApproverRole[]);
  return steps.find((r) => !approval?.approvedRoles?.includes(r)) ?? null;
}
