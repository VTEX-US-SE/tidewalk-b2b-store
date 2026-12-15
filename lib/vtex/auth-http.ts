import "server-only";

import type { AuthFailure, AuthFlow, AuthResult } from "./clients/identity";
import { getVtexConfig } from "./config";
import { authCookieName, buildCookie, parseCookieHeader, tokenTtlSeconds } from "./cookies";

// Shared plumbing for the /api/auth/* route handlers.

export const AUTH_MESSAGES: Record<AuthFailure, string> = {
  INVALID_CREDENTIALS: "Invalid username or password.",
  INVALID_CODE: "That code is wrong or has expired, and it can't be used again. Request a new code.",
  PASSWORD_REUSED: "Choose a password you haven't used before.",
  WEAK_PASSWORD: "Choose a stronger password: at least 8 characters with upper and lower case letters and a number.",
  BLOCKED: "This user is blocked. Contact your administrator.",
  NO_CONTACT: "There's no email on file for this user, so we can't send a code. Contact your administrator.",
  NOT_LINKED: "Your user isn't linked to a buyer organization and contract yet. Contact your administrator or Tidewalk rep.",
  THROTTLED: "Too many attempts. Wait a minute and try again.",
  EXPIRED: "Your sign-in session expired. Start again.",
  UNAVAILABLE: "Sign-in is temporarily unavailable. Try again in a minute.",
};

const FLOW_COOKIE = "tw_auth_flow";
const FLOW_TTL_SECONDS = 10 * 60; // Authenticator's _vss lives ~10 minutes
const DEFAULT_TOKEN_TTL = 24 * 60 * 60;

const noStore = (res: Response) => {
  res.headers.set("Cache-Control", "private, no-store");
  return res;
};

export const isSecure = (request: Request) => new URL(request.url).protocol === "https:";

/** Rejects cross-site POSTs (CSRF): the Origin header, when present, must be our host. */
export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}

export async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = await request.json();
    return body && typeof body === "object" ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export const str = (v: unknown, max: number) => (typeof v === "string" && v.trim() && v.length <= max ? v.trim() : null);

export function errorResponse(reason: AuthFailure | "BAD_REQUEST" | "FORBIDDEN" | "NO_FLOW", message?: string): Response {
  const status =
    reason === "UNAVAILABLE"
      ? 503
      : reason === "THROTTLED"
        ? 429
        : reason === "FORBIDDEN" || reason === "NOT_LINKED" || reason === "BLOCKED"
          ? 403
          : reason === "INVALID_CREDENTIALS" || reason === "INVALID_CODE"
            ? 401
            : 400;
  const text =
    message ??
    (reason in AUTH_MESSAGES
      ? AUTH_MESSAGES[reason as AuthFailure]
      : reason === "NO_FLOW"
        ? "Your code request expired. Ask for a new code."
        : reason === "FORBIDDEN"
          ? "Forbidden"
          : "Check the fields and try again.");
  return noStore(Response.json({ error: text, code: reason }, { status }));
}

/** 200 + VtexIdclientAutCookie_{account} (httpOnly) on our domain; the token never goes in the body. */
export function signedInResponse(request: Request, result: Extract<AuthResult, { ok: true }>): Response {
  const secure = isSecure(request);
  const maxAge = result.expiresInSeconds || tokenTtlSeconds(result.token) || DEFAULT_TOKEN_TTL;
  const res = Response.json({ ok: true });
  res.headers.append("Set-Cookie", buildCookie(authCookieName(getVtexConfig().account), result.token, { maxAge, secure, httpOnly: true }));
  res.headers.append("Set-Cookie", buildCookie(FLOW_COOKIE, "", { maxAge: 0, secure }));
  return noStore(res);
}

export function flowCookie(request: Request, flow: AuthFlow): string {
  const value = Buffer.from(JSON.stringify(flow)).toString("base64url");
  return buildCookie(FLOW_COOKIE, value, { maxAge: FLOW_TTL_SECONDS, secure: isSecure(request), httpOnly: true });
}

export function readFlow(request: Request): AuthFlow | null {
  const raw = parseCookieHeader(request.headers.get("cookie")).get(FLOW_COOKIE);
  if (!raw) return null;
  try {
    const f = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")) as AuthFlow;
    if (typeof f?.vss === "string" && f.vss && typeof f.login === "string" && f.login) return { vss: f.vss, login: f.login };
  } catch {
    // fall through
  }
  return null;
}

export { noStore };
