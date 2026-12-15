import "server-only";

import { ForbiddenError, UnauthorizedError } from "@faststore/api";

import { getVtexConfig } from "./config";
import { decodeVtexToken, getShopperToken } from "./cookies";
import type { VtexAuth } from "./fetch";

// Authorization helpers for custom resolvers. Ported from the reference's
// `src/graphql/thirdParty/resolvers/auth.ts`, which follows
// https://developers.vtex.com/docs/guides/faststore/api-extensions-authentication-in-api-extensions
//
// Rules:
//  1. Validate the shopper token with VTEX ID before any private call.
//  2. Derive identity (user, email, contract) from the validated session/token,
//     never from resolver arguments.
//  3. App-key calls must always be filtered by that identity.

/** Minimal slice of the FastStore GraphQL context these helpers rely on. */
export interface AuthContext {
  headers: Record<string, string | undefined>;
  clients: {
    commerce: {
      vtexid: { validate: () => Promise<{ authStatus?: string } | undefined> };
      session: (search: string) => Promise<SessionResponse | undefined>;
    };
  };
}

interface SessionValue {
  value?: string;
}
export interface SessionResponse {
  id?: string;
  namespaces?: {
    authentication?: Record<string, SessionValue | undefined>;
    profile?: Record<string, SessionValue | undefined>;
    store?: Record<string, SessionValue | undefined>;
    public?: Record<string, SessionValue | undefined>;
  };
}

export interface Shopper {
  /** authentication.storeUserId — stable identifier of the signed-in shopper */
  userId: string;
  /** authentication.storeUserEmail */
  email: string;
  /** profile.email — the email the storefront exposes as `person.email` */
  profileEmail?: string;
  /** Buyer Portal contract the user is logged in with (session customerId / token customerId). */
  contractId: string | null;
  /** Sales representative acting on behalf of a buyer. */
  isRepresentative: boolean;
  /** Validated store token, for forwarding to VTEX. */
  token: string;
  /** Raw incoming Cookie header, for forwarding VTEX cookies. */
  cookieHeader: string;
}

const shopperCache = new WeakMap<object, Promise<Shopper>>();

export function cookieHeaderOf(ctx: Pick<AuthContext, "headers">): string {
  return ctx.headers?.cookie ?? "";
}

/**
 * Throws UnauthorizedError when the shopper token is missing, expired or invalid,
 * and ForbiddenError when VTEX ID refuses access.
 */
export async function validateUserAuthentication(ctx: AuthContext): Promise<void> {
  const token = getShopperToken(cookieHeaderOf(ctx), getVtexConfig().account);
  if (!token) throw new UnauthorizedError("Authentication required");
  try {
    const validation = await ctx.clients.commerce.vtexid.validate();
    if (validation?.authStatus?.toLowerCase() !== "success") {
      throw new UnauthorizedError("Authentication required");
    }
  } catch (error) {
    const status =
      (error as { extensions?: { status?: number } })?.extensions?.status ??
      (error as { status?: number })?.status;
    if (status === 403) throw new ForbiddenError("You are not allowed to access this resource");
    throw new UnauthorizedError("Authentication required");
  }
}

/** Validates the token, then resolves the shopper from the VTEX session. Memoized per request. */
export function getShopper(ctx: AuthContext): Promise<Shopper> {
  const hit = shopperCache.get(ctx);
  if (hit) return hit;
  const p = resolveShopper(ctx);
  shopperCache.set(ctx, p);
  // Do not cache failures: a later call in the same request should re-throw cleanly.
  p.catch(() => shopperCache.delete(ctx));
  return p;
}

async function resolveShopper(ctx: AuthContext): Promise<Shopper> {
  await validateUserAuthentication(ctx);
  const cookieHeader = cookieHeaderOf(ctx);
  const token = getShopperToken(cookieHeader, getVtexConfig().account)!;

  const session = await ctx.clients.commerce.session("");
  const auth = session?.namespaces?.authentication;
  const userId = auth?.storeUserId?.value;
  const email = auth?.storeUserEmail?.value;
  if (!userId || !email) throw new UnauthorizedError("Authentication required");

  // Token was validated above, so its claims can be trusted.
  const claims = decodeVtexToken(token);
  const contractId = auth?.customerId?.value || claims?.customerId || null;

  return {
    userId,
    email,
    profileEmail: session?.namespaces?.profile?.email?.value,
    contractId: contractId && /^[\w.-]{1,64}$/.test(contractId) ? contractId : null,
    isRepresentative: Boolean(claims?.isRepresentative),
    token,
    cookieHeader,
  };
}

/** Shopper must be logged in with a contract (Buyer Portal user). */
export async function requireContract(ctx: AuthContext): Promise<Shopper & { contractId: string }> {
  const shopper = await getShopper(ctx);
  if (!shopper.contractId) throw new ForbiddenError("No contract is associated with this user");
  return shopper as Shopper & { contractId: string };
}

export function shopperAuth(
  shopper: Pick<Shopper, "cookieHeader" | "token">,
): Extract<VtexAuth, { kind: "shopper" }> {
  return { kind: "shopper", cookieHeader: shopper.cookieHeader, token: shopper.token };
}

/** Master Data `_where` values are quoted strings; strip characters that could break out of them. */
export function escapeWhere(value: string): string {
  return String(value).replace(/["\\()]/g, "");
}
