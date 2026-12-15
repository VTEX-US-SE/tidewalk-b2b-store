import "server-only";
import type {
  BffContract,
  BffErrorBody,
  BffErrorCode,
  PageQuery,
  SkuQuantity,
} from "./contract";

/**
 * Thin server-side client for the BFF (docs/BFF_CONTRACT.md). It holds no
 * VTEX keys: it forwards the shopper's VTEX ID token, and the BFF calls VTEX.
 */
export interface BffClientOptions {
  /** BFF base URL; defaults to process.env.BFF_URL. "/v1" is appended. */
  baseUrl?: string;
  /** The shopper's VTEX ID token, forwarded as VtexIdclientAutCookie. */
  userToken?: string | null;
  /** Buyer organization a sales rep is acting for, forwarded as X-Acting-As. */
  actingAs?: string | null;
  timeoutMs?: number;
  fetch?: typeof fetch;
}

export class BffError extends Error {
  constructor(
    readonly code: BffErrorCode,
    message: string,
    readonly status: number,
    readonly path: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "BffError";
  }
}

const STATUS_CODES: Record<number, BffErrorCode> = {
  401: "UNAUTHENTICATED",
  403: "FORBIDDEN",
  404: "NOT_FOUND",
  409: "CONFLICT",
  422: "VALIDATION",
  501: "NOT_IMPLEMENTED",
  502: "UPSTREAM",
};

type Query = Record<string, string | number | undefined | null>;

function qs(query?: Query): string {
  if (!query) return "";
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== null && v !== "") params.set(k, String(v));
  }
  const s = params.toString();
  return s ? `?${s}` : "";
}

const enc = encodeURIComponent;

export function bffBaseUrl(baseUrl = process.env.BFF_URL): string | null {
  const url = baseUrl?.trim();
  if (!url) return null;
  return `${url.replace(/\/+$/, "")}/v1`;
}

export function createBffClient(opts: BffClientOptions = {}): BffContract {
  const base = bffBaseUrl(opts.baseUrl);
  const doFetch = opts.fetch ?? fetch;
  const timeoutMs = opts.timeoutMs ?? 10_000;

  async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
    if (!base) throw new BffError("UNKNOWN", "BFF_URL is not set", 0, path);
    const headers: Record<string, string> = { Accept: "application/json" };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (opts.userToken) headers.VtexIdclientAutCookie = opts.userToken;
    if (opts.actingAs) headers["X-Acting-As"] = opts.actingAs;

    let res: Response;
    try {
      res = await doFetch(`${base}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        cache: "no-store",
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (e) {
      throw new BffError("NETWORK", `BFF unreachable: ${(e as Error).message}`, 0, path);
    }

    const text = await res.text();
    const json: unknown = text ? safeParse(text) : undefined;
    if (!res.ok) {
      const err = (json as Partial<BffErrorBody> | undefined)?.error;
      throw new BffError(
        err?.code ?? STATUS_CODES[res.status] ?? "UNKNOWN",
        err?.message ?? `BFF ${method} ${path} failed with ${res.status}`,
        res.status,
        path,
        err?.details,
      );
    }
    return json as T;
  }

  const get = <T>(path: string) => call<T>("GET", path);
  const post = <T>(path: string, body: unknown = {}) => call<T>("POST", path, body);
  const page = (q?: PageQuery & Query) => qs(q);

  return {
    signIn: (input) => post("/auth/login", input),
    signOut: async () => {
      await post("/auth/logout");
    },
    getMe: () => get("/me"),
    getOrganization: (orgId) => get(`/organizations/${enc(orgId)}`),
    listUnitUsers: (unitId) => get(`/units/${enc(unitId)}/users`),
    listCostCenters: (unitId) => get(`/units/${enc(unitId)}/cost-centers`),
    listAddresses: (unitId) => get(`/units/${enc(unitId)}/addresses`),

    listRoles: () => get("/roles"),

    getContract: (contractId) => get(`/contracts/${enc(contractId)}`),
    searchProducts: (q) => get(`/products${page({ ...q })}`),
    getProduct: (productId) => get(`/products/${enc(productId)}`),
    getPriceForSkus: (items: SkuQuantity[], postalCode?: string) =>
      post("/prices/simulate", postalCode ? { items, postalCode } : { items }),
    listReviews: (productId) => get(`/products/${enc(productId)}/reviews`),

    listShoppingLists: () => get("/lists"),
    createShoppingList: (input) => post("/lists", input),
    setShoppingListItems: (listId, items) => call("PUT", `/lists/${enc(listId)}/items`, { items }),
    listSavedCarts: () => get("/saved-carts"),
    saveCart: (name) => post("/saved-carts", { name }),
    getCart: () => get("/cart"),
    addToCart: (items) => post("/cart/items", { items }),
    updateCartItem: ({ itemId, quantity }) => call("PATCH", `/cart/items/${enc(itemId)}`, { quantity }),
    removeCartItem: (itemId) => call("DELETE", `/cart/items/${enc(itemId)}`),
    clearCart: () => call("DELETE", "/cart/items"),
    resolveQuickOrder: (input) => post("/quick-order/resolve", input),

    placeOrder: (input) => post("/orders", input),
    reorder: (orderId) => post(`/orders/${enc(orderId)}/reorder`),
    listOrders: (q) => get(`/orders${page({ ...q })}`),
    getOrder: (orderId) => get(`/orders/${enc(orderId)}`),
    getInvoice: (orderId) => get(`/orders/${enc(orderId)}/invoice`),

    listQuotes: (q) => get(`/quotes${page({ ...q })}`),
    getQuote: (quoteId) => get(`/quotes/${enc(quoteId)}`),
    createQuote: (input) => post("/quotes", input),
    submitQuote: (quoteId) => post(`/quotes/${enc(quoteId)}/actions/submit`),
    acknowledgeQuote: (quoteId) => post(`/quotes/${enc(quoteId)}/actions/acknowledge`),
    reviseQuote: (quoteId, input) => post(`/quotes/${enc(quoteId)}/actions/review`, input),
    declineQuote: (quoteId, reason) => post(`/quotes/${enc(quoteId)}/actions/decline`, { reason }),
    retractQuoteToDraft: (quoteId) => post(`/quotes/${enc(quoteId)}/actions/retract-to-draft`),
    convertQuoteToCart: (quoteId) => post(`/quotes/${enc(quoteId)}/actions/convert`),
    addQuoteComment: (quoteId, text) => post(`/quotes/${enc(quoteId)}/comments`, { text }),

    listRepCustomers: () => get("/reps/me/customers"),
    startActingAs: (organizationId, userId = null) => post("/session/acting-as", { organizationId, userId }),
    stopActingAs: () => call("DELETE", "/session/acting-as"),

    listApprovals: (q) => get(`/approvals${page({ ...q })}`),
    decideApproval: (orderId, input) => post(`/approvals/${enc(orderId)}/decision`, input),
    listBuyingPolicies: (unitId) => get(`/units/${enc(unitId)}/buying-policies`),

    listBudgets: (unitId) => get(`/units/${enc(unitId)}/budgets`),

    listQuotas: (repId) => get(`/quotas${qs({ repId })}`),
    checkQuota: (input) => post("/quotas/check", input),

    listDistributionCenters: () => get("/distribution-centers"),
    getInventory: (skuIds) => get(`/inventory${qs({ skuIds: skuIds.join(",") })}`),
  };
}

function safeParse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
