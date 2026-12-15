import "server-only";
import { bffBaseUrl } from "./bff/client";

/**
 * Sign-in through the BFF. PENDING CONTRACT ENTRY: lib/bff/contract.ts has no
 * auth method yet. This calls the endpoint the front end expects,
 *   POST {BFF_URL}/v1/auth/login  { email, password }  ->  { token }
 * where `token` is the user's VTEX ID token (VtexIdclientAutCookie), which the
 * front end keeps in an httpOnly cookie and forwards on every BFF call. The
 * password goes to the BFF only and is never stored.
 */
export async function bffSignIn(email: string, password: string): Promise<{ ok: true; token: string } | { ok: false; error: string }> {
  const base = bffBaseUrl();
  if (!base) return { ok: false, error: "Sign-in needs the BFF. Set BFF_URL to connect it." };
  try {
    const res = await fetch(`${base}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ email, password }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (res.status === 401 || res.status === 403) return { ok: false, error: "Email or password is incorrect." };
    if (res.status === 404 || res.status === 501) return { ok: false, error: "The BFF has no sign-in endpoint yet (POST /v1/auth/login)." };
    if (!res.ok) return { ok: false, error: `Sign-in failed (BFF answered ${res.status}).` };
    const body = (await res.json()) as { token?: string };
    return body.token ? { ok: true, token: body.token } : { ok: false, error: "The BFF answered without a session token." };
  } catch {
    return { ok: false, error: "Couldn't reach the BFF." };
  }
}
