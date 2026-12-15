import { checkout, orderFormIdFromCookies } from "@/lib/vtex/clients/checkout";
import { getVtexConfig, hostedCheckoutUrl } from "@/lib/vtex/config";
import { forwardableCookieHeader, getShopperToken } from "@/lib/vtex/cookies";

// GET /api/checkout -> 302 to the standard VTEX hosted checkout
// (https://{account}.myvtex.com/checkout/?orderFormId=...#/cart) with the shopper's cart.

export async function GET(request: Request) {
  const cookieHeader = request.headers.get("cookie") ?? "";
  const back = new URL("/cart", request.url);
  let orderFormId = orderFormIdFromCookies(cookieHeader);

  if (!orderFormId) {
    const token = getShopperToken(cookieHeader, getVtexConfig().account);
    try {
      const of = await checkout.current({ kind: "shopper", cookieHeader: forwardableCookieHeader(cookieHeader), token });
      orderFormId = of.items?.length ? of.orderFormId : null;
    } catch {
      orderFormId = null;
    }
  }
  if (!orderFormId) return Response.redirect(back, 303);

  return new Response(null, {
    status: 302,
    headers: { Location: hostedCheckoutUrl(orderFormId), "Cache-Control": "private, no-store" },
  });
}
