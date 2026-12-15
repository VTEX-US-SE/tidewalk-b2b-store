import "server-only";

import { getVtexConfig } from "../config";
import { parseCookieHeader } from "../cookies";
import { vtexFetch, type VtexAuth } from "../fetch";

// Checkout API (cart). Calls run as the shopper so the orderForm is bound to the
// logged-in Buyer Portal user and priced with their contract. Placing the order
// is delegated to the standard hosted checkout on {account}.myvtex.com
// (see `hostedCheckoutUrl`), so payment never touches this app.

export const CHECKOUT_COOKIE = "checkout.vtex.com";

export interface OrderFormItem {
  id: string;
  productId: string;
  uniqueId: string;
  name: string;
  skuName?: string;
  refId?: string | null;
  quantity: number;
  seller: string;
  /** Cents. */
  price: number;
  /** Cents. */
  listPrice: number;
  /** Cents. */
  sellingPrice: number;
  unitMultiplier?: number;
  imageUrl?: string;
  detailUrl?: string;
  availability?: string;
}

export interface OrderForm {
  orderFormId: string;
  value: number;
  items: OrderFormItem[];
  totalizers?: { id: string; name: string; value: number }[];
  messages?: { code?: string; text: string; status: string }[];
  salesChannel?: string;
  loggedIn?: boolean;
  userProfileId?: string | null;
  clientProfileData?: { email?: string; corporateName?: string | null; isCorporate?: boolean } | null;
  customData?: { customApps?: { id: string; fields: Record<string, string> }[] } | null;
}

export interface CartItemInput {
  id: string;
  quantity: number;
  seller?: string;
}

/** orderFormId from the `checkout.vtex.com=__ofid=...` cookie. */
export function orderFormIdFromCookies(cookieHeader: string): string | null {
  const raw = parseCookieHeader(cookieHeader).get(CHECKOUT_COOKIE);
  const m = raw?.match(/__ofid=([a-f0-9]{32})/i);
  return m ? m[1] : null;
}

export function isOrderFormId(value: string): boolean {
  return /^[a-f0-9]{32}$/i.test(value);
}

type Shopper = Extract<VtexAuth, { kind: "shopper" }>;
type CookieSink = (setCookies: string[]) => void;

const enc = encodeURIComponent;
const sc = () => getVtexConfig().salesChannel;

export const checkout = {
  /** Current cart of the shopper (from the checkout cookie / profile), created when missing. */
  current: (auth: Shopper, onSetCookie?: CookieSink) =>
    vtexFetch<OrderForm>({
      base: "commerce",
      path: "/api/checkout/pub/orderForm",
      query: { sc: sc() },
      auth,
      onSetCookie,
    }),
  get: (auth: Shopper, orderFormId: string, onSetCookie?: CookieSink) =>
    vtexFetch<OrderForm>({
      base: "commerce",
      path: `/api/checkout/pub/orderForm/${enc(orderFormId)}`,
      query: { sc: sc() },
      auth,
      onSetCookie,
    }),
  addItems: (auth: Shopper, orderFormId: string, items: CartItemInput[], onSetCookie?: CookieSink) =>
    vtexFetch<OrderForm>({
      base: "commerce",
      method: "POST",
      path: `/api/checkout/pub/orderForm/${enc(orderFormId)}/items`,
      query: { sc: sc(), allowedOutdatedData: "paymentData" },
      body: { orderItems: items.map((i) => ({ id: i.id, quantity: i.quantity, seller: i.seller ?? "1" })) },
      auth,
      onSetCookie,
    }),
  /** Update quantities by item index (quantity 0 removes). */
  updateItems: (auth: Shopper, orderFormId: string, items: { index: number; quantity: number }[], onSetCookie?: CookieSink) =>
    vtexFetch<OrderForm>({
      base: "commerce",
      method: "POST",
      path: `/api/checkout/pub/orderForm/${enc(orderFormId)}/items/update`,
      query: { allowedOutdatedData: "paymentData" },
      body: { orderItems: items },
      auth,
      onSetCookie,
    }),
  removeAll: (auth: Shopper, orderFormId: string, onSetCookie?: CookieSink) =>
    vtexFetch<OrderForm>({
      base: "commerce",
      method: "POST",
      path: `/api/checkout/pub/orderForm/${enc(orderFormId)}/items/removeAll`,
      body: {},
      auth,
      onSetCookie,
    }),
  /** Prices items for the shopper's contract without touching the cart (quick order, stock & price check). */
  simulate: (auth: Shopper | { kind: "none" }, items: CartItemInput[], opts: { postalCode?: string; country?: string } = {}) =>
    vtexFetch<{
      items: { id: string; requestIndex: number; quantity: number; seller: string; price: number; listPrice: number; sellingPrice: number; availability: string; unitMultiplier?: number }[];
      logisticsInfo?: { itemIndex: number; stockBalance?: number; slas: unknown[] }[];
      messages?: { text: string; status: string }[];
    }>({
      base: "commerce",
      method: "POST",
      path: "/api/checkout/pub/orderForms/simulation",
      query: { sc: sc() },
      body: {
        items: items.map((i) => ({ id: i.id, quantity: i.quantity, seller: i.seller ?? "1" })),
        ...(opts.postalCode ? { postalCode: opts.postalCode, country: opts.country ?? getVtexConfig().country } : {}),
      },
      auth,
    }),
};
