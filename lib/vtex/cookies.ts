// Cookie helpers for forwarding the shopper's VTEX identity, ported from the
// Buyer Portal plugin (`features/shared/utils/cookie.ts`). Pure functions so they
// can be unit-tested and used from route handlers, resolvers and server actions.

export const AUTH_COOKIE_PREFIX = "VtexIdclientAutCookie";

/** Store-audience auth cookie name, e.g. VtexIdclientAutCookie_seglobal4. */
export function authCookieName(account: string): string {
  return `${AUTH_COOKIE_PREFIX}_${account}`;
}

/** Parses a Cookie header into a map. Later duplicates win, values are URI-decoded when possible. */
export function parseCookieHeader(header: string | null | undefined): Map<string, string> {
  const out = new Map<string, string>();
  if (!header) return out;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const name = part.slice(0, idx).trim();
    const raw = part.slice(idx + 1).trim();
    if (!name) continue;
    let value = raw;
    try {
      value = decodeURIComponent(raw);
    } catch {
      // keep raw value
    }
    out.set(name, value);
  }
  return out;
}

export function serializeCookies(cookies: Map<string, string>): string {
  return Array.from(cookies, ([k, v]) => `${k}=${encodeURIComponent(v)}`).join("; ");
}

/** Shopper's store auth token from a Cookie header, or null. */
export function getShopperToken(cookieHeader: string | null | undefined, account: string): string | null {
  return parseCookieHeader(cookieHeader).get(authCookieName(account)) || null;
}

// `vtex_session` is dropped when forwarding, like the plugin does, so VTEX
// resolves the session from the auth cookie instead of a possibly stale segment.
const DROP_WHEN_FORWARDING = new Set(["vtex_session"]);

/**
 * Builds the Cookie header to forward to VTEX: only VTEX cookies (auth, segment,
 * checkout orderForm) and never our own app cookies.
 */
export function forwardableCookieHeader(cookieHeader: string | null | undefined): string {
  // Forward raw `name=value` pairs untouched: re-encoding would break values such
  // as `checkout.vtex.com=__ofid=<id>` that VTEX expects verbatim.
  const forwarded: string[] = [];
  const seen = new Set<string>();
  for (const part of (cookieHeader ?? "").split(";")) {
    const pair = part.trim();
    const idx = pair.indexOf("=");
    if (idx <= 0) continue;
    const name = pair.slice(0, idx).trim();
    const lower = name.toLowerCase();
    if (DROP_WHEN_FORWARDING.has(lower) || seen.has(name)) continue;
    if (lower.includes("vtex") || lower.startsWith("checkout")) {
      seen.add(name);
      forwarded.push(pair);
    }
  }
  return forwarded.join("; ");
}

/** Claims carried by the VTEX ID store token. */
export interface VtexTokenClaims {
  sub?: string;
  account?: string;
  audience?: string;
  sess?: string;
  exp?: number;
  type?: string;
  userId?: string;
  iat?: number;
  /** Buyer Portal: the contract (customer) the user is logged in with. */
  customerId?: string;
  /** Buyer Portal: sales representative impersonating a buyer. */
  isRepresentative?: boolean;
  iss?: string;
  jti?: string;
}

/**
 * Decodes the JWT payload WITHOUT verifying the signature. Only use the result
 * after the token was validated by VTEX ID (see `validateUserAuthentication`),
 * or for non-security purposes such as cookie expiry.
 */
export function decodeVtexToken(token: string | null | undefined): VtexTokenClaims | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length < 2) return null;
  try {
    const json = Buffer.from(parts[1].replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
    const claims = JSON.parse(json);
    return claims && typeof claims === "object" ? (claims as VtexTokenClaims) : null;
  } catch {
    return null;
  }
}

/** Seconds until the token expires (0 when expired or unknown). */
export function tokenTtlSeconds(token: string, now = Date.now()): number {
  const exp = decodeVtexToken(token)?.exp;
  if (!exp) return 0;
  return Math.max(0, Math.floor(exp - now / 1000));
}

/** Extracts `name=value` pairs from Set-Cookie headers. */
export function parseSetCookie(setCookie: string): { name: string; value: string } | null {
  const m = setCookie.match(/^\s*([^=;\s]+)=([^;]*)/);
  return m ? { name: m[1], value: m[2] } : null;
}

/**
 * Rewrites a VTEX Set-Cookie (e.g. Domain=.myvtex.com) so the browser stores it
 * on OUR host: drops Domain, forces Path=/ and SameSite=Lax, and keeps Secure
 * only on https (so local http dev still works).
 */
export function rewriteSetCookie(setCookie: string, secure: boolean): string | null {
  const parsed = parseSetCookie(setCookie);
  if (!parsed) return null;
  const attrs = setCookie
    .split(";")
    .slice(1)
    .map((a) => a.trim())
    .filter(Boolean)
    .filter((a) => !/^(domain|path|samesite|secure)\b/i.test(a));
  const out = [`${parsed.name}=${parsed.value}`, "Path=/", ...attrs, "SameSite=Lax"];
  if (secure) out.push("Secure");
  return out.join("; ");
}

/** Serializes our own cookie (auth token etc.). */
export function buildCookie(
  name: string,
  value: string,
  opts: { maxAge?: number; httpOnly?: boolean; secure: boolean },
): string {
  const parts = [`${name}=${value}`, "Path=/", "SameSite=Lax"];
  if (opts.maxAge !== undefined) parts.push(`Max-Age=${Math.max(0, Math.floor(opts.maxAge))}`);
  if (opts.httpOnly !== false) parts.push("HttpOnly");
  if (opts.secure) parts.push("Secure");
  return parts.join("; ");
}
