import "server-only";

import { ForbiddenError } from "@faststore/api";

import { getShopper, requireContract, shopperAuth, type AuthContext, type Shopper } from "@/lib/vtex/auth";
import { orgUnits, type BpUserUnit } from "@/lib/vtex/clients/buyer-portal";
import { checkout, orderFormIdFromCookies, type OrderForm } from "@/lib/vtex/clients/checkout";
import { getVtexConfig } from "@/lib/vtex/config";
import { parseSetCookie } from "@/lib/vtex/cookies";
import { toClientError } from "@/lib/vtex/fetch";
import { mapCart } from "@/lib/vtex/mappers";

/** FastStore GraphQL context (subset we use) + our per-request memo. */
export interface Ctx extends AuthContext {
  storage: { cookies: Map<string, { value: string; setCookie: string }> };
}

export type Resolver<A = Record<string, never>, R = unknown> = (root: unknown, args: A, ctx: Ctx) => Promise<R>;

/**
 * Wraps a resolver so that any error reaching the client is a typed, masked
 * FastStore error (401/403/404/400 kept, everything else -> generic 500).
 */
export function safe<A, R>(label: string, fn: Resolver<A, R>): Resolver<A, R> {
  return async (root, args, ctx) => {
    try {
      return await fn(root, args, ctx);
    } catch (err) {
      throw toClientError(err, label);
    }
  };
}

/**
 * Queues VTEX Set-Cookie headers (e.g. checkout.vtex.com) to be sent to the
 * browser, using FastStore's `storage.cookies` so native and custom resolvers share
 * one mechanism. The route handler rewrites them for our domain.
 */
export function forwardSetCookies(ctx: Ctx, setCookies: string[]) {
  for (const sc of setCookies) {
    const c = parseSetCookie(sc);
    if (!c) continue;
    const lower = c.name.toLowerCase();
    if (lower.startsWith("checkout.vtex.com") || lower.startsWith("vtex_segment") || lower.startsWith("vtex_session")) {
      ctx.storage.cookies.set(c.name, { value: c.value, setCookie: sc });
    }
  }
}

const orgUnitMemo = new WeakMap<object, Promise<BpUserUnit["orgUnit"] | null>>();

/** The shopper's organization unit (Buyer Portal `users/{userId}/units`), memoized per request. */
export function orgUnitOf(ctx: Ctx, shopper: Shopper): Promise<BpUserUnit["orgUnit"] | null> {
  let p = orgUnitMemo.get(ctx);
  if (!p) {
    p = orgUnits
      .byUser(shopperAuth(shopper), shopper.userId)
      .then((r) => r?.orgUnit ?? null)
      .catch((err) => {
        console.error("[b2b] org unit lookup failed", (err as Error).message);
        return null;
      });
    orgUnitMemo.set(ctx, p);
  }
  return p;
}

/** Shopper with contract and org unit; throws when the user is not a Buyer Portal member. */
export async function requireBuyer(ctx: Ctx) {
  const shopper = await requireContract(ctx);
  const unit = await orgUnitOf(ctx, shopper);
  if (!unit?.id) throw new ForbiddenError("User is not assigned to an organization unit");
  return { shopper, orgUnitId: unit.id, orgUnit: unit };
}

export { getShopper, shopperAuth };

/** Current cart id: from the checkout cookie, or the shopper's current orderForm. */
export async function currentOrderForm(ctx: Ctx, shopper: Shopper): Promise<OrderForm> {
  const auth = shopperAuth(shopper);
  const sink = (c: string[]) => forwardSetCookies(ctx, c);
  const fromCookie = orderFormIdFromCookies(shopper.cookieHeader);
  if (fromCookie) {
    try {
      return await checkout.get(auth, fromCookie, sink);
    } catch {
      // stale cookie (cart converted/expired): fall through to a fresh cart
    }
  }
  return checkout.current(auth, sink);
}

export function cartView(of: OrderForm) {
  const { account, workspace } = getVtexConfig();
  return mapCart(of, account, workspace);
}
