import "server-only";

import { getVtexConfig } from "../config";
import { authCookieName, parseSetCookie } from "../cookies";
import { vtexFetch, VtexHttpError } from "../fetch";

// Shopper authentication for a headless storefront, based on the
// "VTEX Headless HTTP Collection" (Customer Authentication folder):
//
//  - B2B Buyer Portal users log in with a USERNAME (or email) + password through
//    Authenticator ("Alt Key" folder): authentication/start sets a `_vss` cookie,
//    classic/validate with that cookie returns the store auth cookie.
//    https://help.vtex.com/en/docs/tutorials/login-for-b2b-stores
//  - VTEX ID classic (email + password + authenticationToken) is kept as a fallback
//    for accounts/users not migrated to Authenticator.
//  - Access-key / OTP login is NOT supported for B2B users (only for password recovery).
//  - SSO (OAuth token exchange, "Headless Demo" collection) can be added once an
//    identity provider is configured on the account (none on seglobal4 today).

export type LoginFailure = "INVALID_CREDENTIALS" | "BLOCKED" | "UNAVAILABLE";

export type LoginResult =
  | { ok: true; token: string; expiresInSeconds: number | null; method: "authenticator" | "vtexid" }
  | { ok: false; reason: LoginFailure };

interface ValidateResponse {
  authStatus?: string;
  authCookie?: { Name?: string; Value?: string } | null;
  accountAuthCookie?: { Name?: string; Value?: string } | null;
  expiresIn?: number;
}

function tokenFrom(setCookies: string[], body: ValidateResponse | undefined): string | null {
  const name = authCookieName(getVtexConfig().account);
  for (const sc of setCookies) {
    const c = parseSetCookie(sc);
    if (c?.name === name && c.value) return c.value;
  }
  if (body?.accountAuthCookie?.Name === name && body.accountAuthCookie.Value) return body.accountAuthCookie.Value;
  return null;
}

function failureFrom(body: ValidateResponse | undefined): LoginFailure {
  const status = body?.authStatus?.toLowerCase() ?? "";
  if (status.includes("block")) return "BLOCKED";
  return "INVALID_CREDENTIALS";
}

/** Authenticator username/password login (Buyer Portal). */
async function loginWithAuthenticator(login: string, password: string): Promise<LoginResult | null> {
  const { account } = getVtexConfig();
  let vss: string | null = null;
  try {
    await vtexFetch({
      base: "commerce",
      method: "POST",
      path: "/api/authenticator/pub/authentication/start",
      query: { an: account },
      form: true,
      body: { accountName: account, scope: account, user: login },
      auth: { kind: "none" },
      onSetCookie: (cookies) => {
        for (const sc of cookies) {
          const c = parseSetCookie(sc);
          if (c?.name === "_vss") vss = c.value;
        }
      },
    });
  } catch (err) {
    // 404/405: Authenticator flow not enabled for this account → fall back to VTEX ID.
    if (err instanceof VtexHttpError && (err.status === 404 || err.status === 405)) return null;
    if (err instanceof VtexHttpError && err.status < 500) return { ok: false, reason: "INVALID_CREDENTIALS" };
    return { ok: false, reason: "UNAVAILABLE" };
  }
  if (!vss) return null;

  const setCookies: string[] = [];
  let body: ValidateResponse | undefined;
  try {
    body = await vtexFetch<ValidateResponse>({
      base: "commerce",
      method: "POST",
      path: "/api/authenticator/pub/authentication/classic/validate",
      query: { an: account },
      form: true,
      body: { login, password },
      headers: { Cookie: `_vss=${vss}` },
      auth: { kind: "none" },
      onSetCookie: (c) => setCookies.push(...c),
    });
  } catch (err) {
    if (err instanceof VtexHttpError && err.status < 500) return { ok: false, reason: failureFrom(err.body as ValidateResponse) };
    return { ok: false, reason: "UNAVAILABLE" };
  }
  const token = tokenFrom(setCookies, body);
  if (!token) return { ok: false, reason: failureFrom(body) };
  return { ok: true, token, expiresInSeconds: body?.expiresIn ?? null, method: "authenticator" };
}

/** VTEX ID classic email/password login (B2C-style accounts). */
async function loginWithVtexId(email: string, password: string): Promise<LoginResult> {
  const { account, locale } = getVtexConfig();
  try {
    const start = await vtexFetch<{ authenticationToken?: string; showClassicAuthentication?: boolean }>({
      base: "commerce",
      path: "/api/vtexid/pub/authentication/start",
      query: { scope: account, locale },
      auth: { kind: "none" },
    });
    if (!start?.authenticationToken || start.showClassicAuthentication === false) {
      return { ok: false, reason: "UNAVAILABLE" };
    }
    const setCookies: string[] = [];
    const body = await vtexFetch<ValidateResponse>({
      base: "commerce",
      method: "POST",
      path: "/api/vtexid/pub/authentication/classic/validate",
      form: true,
      body: { email, password, authenticationToken: start.authenticationToken },
      auth: { kind: "none" },
      onSetCookie: (c) => setCookies.push(...c),
    });
    const token = tokenFrom(setCookies, body);
    if (!token || body?.authStatus?.toLowerCase() !== "success") return { ok: false, reason: failureFrom(body) };
    return { ok: true, token, expiresInSeconds: body?.expiresIn ?? null, method: "vtexid" };
  } catch (err) {
    if (err instanceof VtexHttpError && err.status < 500) return { ok: false, reason: "INVALID_CREDENTIALS" };
    return { ok: false, reason: "UNAVAILABLE" };
  }
}

export async function login(loginOrEmail: string, password: string): Promise<LoginResult> {
  const viaAuthenticator = await loginWithAuthenticator(loginOrEmail, password);
  if (viaAuthenticator) return viaAuthenticator;
  if (!loginOrEmail.includes("@")) return { ok: false, reason: "INVALID_CREDENTIALS" };
  return loginWithVtexId(loginOrEmail, password);
}

/** Invalidates the token on VTEX ID (best effort). */
export async function logout(token: string): Promise<void> {
  const { account } = getVtexConfig();
  try {
    await vtexFetch({
      base: "commerce",
      path: "/api/vtexid/pub/authentication/logout",
      query: { scope: account },
      headers: { Accept: "text/plain", Cookie: `${authCookieName(account)}=${token}` },
      auth: { kind: "none" },
    });
  } catch {
    // Cookie is cleared locally regardless.
  }
}

/** Who is logged in according to VTEX ID (null when the token is invalid/expired). */
export async function authenticatedUser(token: string): Promise<{ userId: string; user: string } | null> {
  const { account } = getVtexConfig();
  try {
    const res = await vtexFetch<{ userId?: string; user?: string } | null>({
      base: "commerce",
      path: "/api/vtexid/pub/authenticated/user",
      headers: { Cookie: `${authCookieName(account)}=${token}` },
      auth: { kind: "none" },
    });
    return res?.userId ? { userId: res.userId, user: res.user ?? "" } : null;
  } catch {
    return null;
  }
}
