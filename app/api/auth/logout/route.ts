import { logout } from "@/lib/vtex/clients/identity";
import { getVtexConfig } from "@/lib/vtex/config";
import { authCookieName, buildCookie, getShopperToken } from "@/lib/vtex/cookies";
import { CHECKOUT_COOKIE } from "@/lib/vtex/clients/checkout";

// POST -> invalidates the VTEX token and clears auth + cart cookies.

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== new URL(request.url).host) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }
  const { account } = getVtexConfig();
  const token = getShopperToken(request.headers.get("cookie"), account);
  if (token) await logout(token);

  const secure = new URL(request.url).protocol === "https:";
  const res = Response.json({ ok: true });
  res.headers.append("Set-Cookie", buildCookie(authCookieName(account), "", { maxAge: 0, secure }));
  res.headers.append("Set-Cookie", buildCookie(CHECKOUT_COOKIE, "", { maxAge: 0, secure, httpOnly: false }));
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}
