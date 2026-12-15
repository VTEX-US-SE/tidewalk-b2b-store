export interface QuotaStatus {
  allocated: number;
  used: number;
  remaining: number;
}

export function quotaStatus(allocated: number, used: number): QuotaStatus {
  return { allocated, used, remaining: Math.max(0, allocated - used) };
}

export type QuotaCheck =
  | { ok: true; remainingAfter: number }
  | { ok: false; remaining: number; requested: number; message: string };

/**
 * Checks a request for a new product against a rep's seasonal allocation.
 * Requests that would push usage past the allocation are blocked whole:
 * no partial fills, so the buyer and rep decide what to cut.
 */
export function checkQuota(allocated: number, used: number, requested: number): QuotaCheck {
  if (!Number.isInteger(requested) || requested < 0) {
    return { ok: false, remaining: Math.max(0, allocated - used), requested, message: "Quantity must be a whole number" };
  }
  const remaining = Math.max(0, allocated - used);
  if (requested > remaining) {
    return {
      ok: false,
      remaining,
      requested,
      message: `Only ${remaining} pairs left in this allocation; ${requested} requested`,
    };
  }
  return { ok: true, remainingAfter: remaining - requested };
}
