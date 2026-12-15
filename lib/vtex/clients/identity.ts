import "server-only";

import { getVtexConfig } from "../config";
import { authCookieName, decodeVtexToken, parseSetCookie } from "../cookies";
import { vtexFetch, VtexHttpError } from "../fetch";

// B2B (Buyer Portal) shopper login through VTEX Authenticator — the same calls the
// hosted login app (vtex.login-alternative-key) makes. Accounts with "Login with
// Alternative Keys" reject the old /api/vtexid/pub/authentication/classic/validate.
//
//   start      POST /pub/authentication/start           -> `_vss` cookie (carried by every step below)
//   signin     POST /bff/storefront/signin {login}      -> { nextStep: PasswordLogIn | CreatePassword, maskedEmail }
//                                                          (CreatePassword: VTEX already emailed a code)
//   password   POST /pub/authentication/classic/validate {login, password}
//   code       POST /bff/storefront/accesscode {login}  -> emails a single-use code (~5 min)
//   new pwd    POST /pub/authentication/classic/setpassword?expireSessions=true {login, newPassword, accesskey}
//              (signs the user in; a wrong code or rejected password consumes the code)
//   contract   POST /storefront/credential/switch-properties {properties:{customerId}} (JSON, token cookie)
//              -> new token with customerId/unitId
//
// There is no code-only sign-in for B2B users: the emailed code only creates/resets the password.
// Successful calls return the token in the body's `authCookie` and as Set-Cookie on VTEX's host.

const BASE = "/api/authenticator/v1";

export type AuthFailure =
  | "INVALID_CREDENTIALS"
  | "INVALID_CODE"
  | "PASSWORD_REUSED"
  | "WEAK_PASSWORD"
  | "BLOCKED"
  | "NO_CONTACT"
  | "NOT_LINKED"
  | "THROTTLED"
  | "EXPIRED"
  | "UNAVAILABLE";

export type AuthResult =
  | { ok: true; token: string; expiresInSeconds: number | null }
  | { ok: false; reason: AuthFailure };

/** State carried between steps (kept in a short-lived httpOnly cookie on our domain). */
export interface AuthFlow {
  vss: string;
  login: string;
}

export type NextStep = "PasswordLogIn" | "CreatePassword";

interface AuthBody {
  authStatus?: string;
  authCookie?: { Name?: string; Value?: string } | null;
  accountAuthCookie?: { Name?: string; Value?: string } | null;
  expiresIn?: number;
  passwordWeaknesses?: unknown;
}

function tokenFrom(setCookies: string[], body: AuthBody | undefined): string | null {
  const name = authCookieName(getVtexConfig().account);
  for (const sc of setCookies) {
    const c = parseSetCookie(sc);
    if (c?.name === name && c.value) return c.value;
  }
  for (const c of [body?.authCookie, body?.accountAuthCookie]) {
    if (c?.Value && (c.Name === name || c.Name?.startsWith("VtexIdclientAutCookie"))) return c.Value;
  }
  return null;
}

/** Maps Authenticator's authStatus / HTTP status to our failure codes. */
export function failureFrom(status: number, body: AuthBody | undefined, wrong: AuthFailure = "INVALID_CREDENTIALS"): AuthFailure {
  const s = (body?.authStatus ?? "").toLowerCase();
  if (status === 429 || s === "exceededusagelimits") return "THROTTLED";
  if (s === "blockeduser" || s.includes("block")) return "BLOCKED";
  if (s === "passwordalreadyused") return "PASSWORD_REUSED";
  if (s === "untrustedpersonaldata") return "NO_CONTACT";
  if (s === "invalidtoken") return "EXPIRED";
  if (s === "invalidb2bclaims" || s === "gatekeeperloginsessionmismatch" || s.includes("contract") || (status === 403 && s !== "wrongcredentials"))
    return "NOT_LINKED";
  if (Array.isArray(body?.passwordWeaknesses) && body.passwordWeaknesses.length) return "WEAK_PASSWORD";
  if (status >= 500) return "UNAVAILABLE";
  return wrong;
}

async function call<T extends AuthBody = AuthBody>(
  path: string,
  opts: { body?: Record<string, string>; json?: unknown; cookie?: string; query?: Record<string, string> },
): Promise<{ status: number; body: T | undefined; setCookies: string[] }> {
  const { account } = getVtexConfig();
  const setCookies: string[] = [];
  try {
    const body = await vtexFetch<T>({
      base: "commerce",
      method: "POST",
      path: `${BASE}${path}`,
      query: { an: account, scope: account, ...opts.query },
      form: opts.json === undefined,
      body: opts.json ?? opts.body ?? {},
      headers: opts.cookie ? { Cookie: opts.cookie } : undefined,
      auth: { kind: "none" },
      onSetCookie: (c) => setCookies.push(...c),
    });
    return { status: 200, body, setCookies };
  } catch (err) {
    if (err instanceof VtexHttpError) return { status: err.status, body: err.body as T, setCookies };
    return { status: 503, body: undefined, setCookies };
  }
}

function signedIn(r: { status: number; body: AuthBody | undefined; setCookies: string[] }, wrong: AuthFailure): AuthResult {
  const token = tokenFrom(r.setCookies, r.body);
  const success = (r.body?.authStatus ?? "").toLowerCase() === "success";
  if (r.status === 200 && token && (success || !r.body?.authStatus)) {
    return { ok: true, token, expiresInSeconds: r.body?.expiresIn && r.body.expiresIn > 0 ? r.body.expiresIn : null };
  }
  return { ok: false, reason: failureFrom(r.status === 200 ? 400 : r.status, r.body, wrong) };
}

/** start: opens an Authenticator flow for this login and returns its `_vss`. */
async function start(login: string): Promise<{ ok: true; flow: AuthFlow } | { ok: false; reason: AuthFailure }> {
  const { account } = getVtexConfig();
  const r = await call("/pub/authentication/start", { body: { accountName: account, scope: account, user: login, returnUrl: "/", fingerprint: "" } });
  const vss = r.setCookies.map(parseSetCookie).find((c) => c?.name === "_vss" && c.value)?.value;
  if (vss) return { ok: true, flow: { vss, login } };
  return { ok: false, reason: r.status >= 500 || r.status === 200 ? "UNAVAILABLE" : failureFrom(r.status, r.body) };
}

const vssCookie = (flow: AuthFlow) => `_vss=${flow.vss}`;

/**
 * Identifies the user: PasswordLogIn, or CreatePassword (first access — VTEX has just emailed a code).
 * Returns the flow to keep for the next step.
 */
export async function identify(
  login: string,
): Promise<{ ok: true; flow: AuthFlow; nextStep: NextStep; maskedEmail: string | null } | { ok: false; reason: AuthFailure }> {
  const s = await start(login);
  if (!s.ok) return s;
  const r = await call<AuthBody & { nextStep?: string; maskedEmail?: string | null }>("/bff/storefront/signin", { body: { login }, cookie: vssCookie(s.flow) });
  if (r.status !== 200 || !r.body?.nextStep) return { ok: false, reason: failureFrom(r.status, r.body) };
  const nextStep: NextStep = /createpassword/i.test(r.body.nextStep) ? "CreatePassword" : "PasswordLogIn";
  return { ok: true, flow: s.flow, nextStep, maskedEmail: r.body.maskedEmail ?? null };
}

/** Username/email + password. Uses the given flow (from identify) or opens a new one. */
export async function login(loginOrEmail: string, password: string, flow?: AuthFlow | null): Promise<AuthResult> {
  let f = flow && flow.login === loginOrEmail ? flow : null;
  if (!f) {
    const s = await start(loginOrEmail);
    if (!s.ok) return s;
    f = s.flow;
  }
  return signedIn(await call("/pub/authentication/classic/validate", { body: { login: loginOrEmail, password }, cookie: vssCookie(f) }), "INVALID_CREDENTIALS");
}

/** Emails a single-use code to create or reset the password ("forgot password", resend). */
export async function sendAccessCode(
  loginOrEmail: string,
): Promise<{ ok: true; flow: AuthFlow; maskedEmail: string | null } | { ok: false; reason: AuthFailure }> {
  const s = await start(loginOrEmail);
  if (!s.ok) return s;
  const r = await call<AuthBody & { maskedEmail?: string | null }>("/bff/storefront/accesscode", { body: { login: loginOrEmail }, cookie: vssCookie(s.flow) });
  if (r.status !== 200) return { ok: false, reason: failureFrom(r.status, r.body) };
  return { ok: true, flow: s.flow, maskedEmail: r.body?.maskedEmail ?? null };
}

/** Sets a new password with the emailed code; VTEX signs the user in on success. */
export async function setPassword(flow: AuthFlow, code: string, newPassword: string): Promise<AuthResult> {
  const r = await call("/pub/authentication/classic/setpassword", {
    query: { expireSessions: "true" },
    body: { login: flow.login, newPassword, accesskey: code },
    cookie: vssCookie(flow),
  });
  return signedIn(r, "INVALID_CODE");
}

/** Re-issues the token for another contract of the user's unit (organization picker). */
export async function switchContract(token: string, customerId: string): Promise<AuthResult> {
  const { account } = getVtexConfig();
  const r = await call("/storefront/credential/switch-properties", {
    json: { properties: { customerId } },
    cookie: `${authCookieName(account)}=${token}`,
  });
  return signedIn(r, "NOT_LINKED");
}

/** Contract/unit claims of a (validated) Authenticator token. */
export function tokenClaims(token: string): { customerId: string | null; unitId: string | null; userId: string | null } {
  const c = decodeVtexToken(token);
  return { customerId: c?.customerId || null, unitId: (c as { unitId?: string } | null)?.unitId || null, userId: c?.userId || null };
}

// ---------------------------------------------------------------- session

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
