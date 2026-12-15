import { login } from "@/lib/vtex/clients/identity";
import { getVtexConfig } from "@/lib/vtex/config";
import { authCookieName, buildCookie, tokenTtlSeconds } from "@/lib/vtex/cookies";

// POST { login, password } -> sets VtexIdclientAutCookie_{account} (httpOnly) on our domain.
// The token is never returned in the body.

const MESSAGES = {
  INVALID_CREDENTIALS: "Invalid username or password",
  BLOCKED: "This user is blocked. Contact your administrator.",
  UNAVAILABLE: "Login is temporarily unavailable",
} as const;

function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  return !origin || new URL(origin).host === new URL(request.url).host;
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return Response.json({ error: "Forbidden" }, { status: 403 });

  let body: { login?: unknown; password?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const user = typeof body.login === "string" ? body.login.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!user || !password || user.length > 254 || password.length > 256) {
    return Response.json({ error: MESSAGES.INVALID_CREDENTIALS }, { status: 400 });
  }

  const result = await login(user, password);
  if (!result.ok) {
    const status = result.reason === "UNAVAILABLE" ? 503 : 401;
    return Response.json({ error: MESSAGES[result.reason], code: result.reason }, { status });
  }

  const secure = new URL(request.url).protocol === "https:";
  const maxAge = result.expiresInSeconds ?? tokenTtlSeconds(result.token) ?? 86_400;
  const res = Response.json({ ok: true });
  res.headers.append(
    "Set-Cookie",
    buildCookie(authCookieName(getVtexConfig().account), result.token, { maxAge, secure, httpOnly: true }),
  );
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}
