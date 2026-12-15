import "server-only";

import { vtexFetch, type VtexAuth } from "../fetch";

// B2B Buyer Portal Quotes API: https://developers.vtex.com/docs/api-reference/quotes-api
// Auth is role based on the *user token*: the store token in
// `VtexIdclientAutCookie_{account}` resolves to the Buyer role. App keys are
// rejected (401), so every call here runs as the shopper.
//
// SECURITY: "List quotes" returns every quote in the account (no per-user filter).
// Callers must always pass `customerId` from the shopper's validated session.

type Shopper = Extract<VtexAuth, { kind: "shopper" }>;

export const QUOTE_STATUSES = [
  "Draft",
  "Requested",
  "InReview",
  "Reviewed",
  "Declined",
  "Expired",
  "ConvertedToCart",
] as const;
export type QuoteStatus = (typeof QUOTE_STATUSES)[number];

export interface QuoteCharge {
  value?: {
    basis?: { type?: string; unitPrice?: number };
    amount?: number;
    currency?: string;
    adjustments?: {
      type?: "Discount" | "Fee" | "Surcharge" | "Tax";
      scope?: "Unit" | "Total" | "Item" | "Shipping";
      amount?: number;
      origin?: "Promotion" | "Manual" | "Agreement" | "System";
      description?: string;
    }[];
  };
  isRequired?: boolean;
}

export interface QuoteItem {
  id: string;
  name?: string;
  seller: string;
  quantity: number;
  uniqueId?: string;
  productId?: string;
  charge?: QuoteCharge;
}

export interface Quote {
  id: string;
  label?: string;
  owner?: string;
  cartId?: string;
  origin?: string;
  status: QuoteStatus;
  warnings?: { code: string; items?: { id: string; seller: string; requested: number }[] }[];
  createdAt: string;
  createdBy?: string;
  expiresAt?: string;
  lastUpdate?: string;
  requestedAt?: string;
  reviewedAt?: string;
  declinedAt?: string;
  declineReason?: string;
  convertedAt?: string;
  requesterDescription?: string;
  assignedReviewerId?: string;
  negotiation?: {
    items?: QuoteItem[];
    amount?: number;
    totalQuantity?: number;
    customer?: { id?: string };
    shopper?: { id?: string; name?: string };
    totalizers?: { id: string; value: number }[];
  };
}

export interface QuoteSummary {
  id: string;
  label?: string;
  owner?: string;
  amount?: number;
  origin?: string;
  status: QuoteStatus;
  createdAt: string;
  createdBy?: string;
  expiresAt?: string;
  customerId?: string;
  lastUpdate?: string;
  totalQuantity?: number;
  latestVersionNumber?: number;
}

export interface QuotePage {
  items: QuoteSummary[];
  pageSize: number;
  pageNumber: number;
  totalItems: number;
}

export interface QuoteComment {
  id: string;
  content: string;
  quoteId: string;
  authorId: string;
  createdAt: string;
  authorType: "Customer" | "Admin";
  visibility: "Public" | "Internal";
}

const enc = encodeURIComponent;
const q = <T>(auth: Shopper, path: string, init: { method?: "GET" | "POST" | "PATCH"; body?: unknown; query?: Record<string, string | number | undefined> } = {}) =>
  vtexFetch<T>({ base: "commerce", path: `/api/quoting/quotes${path}`, auth, ...init });

export const quotes = {
  list: (
    auth: Shopper,
    params: {
      customerId: string;
      status?: QuoteStatus[];
      pageNumber?: number;
      pageSize?: number;
      label?: string;
      sort?: string;
    },
  ) =>
    q<QuotePage>(auth, "", {
      query: {
        customerId: params.customerId,
        status: params.status?.length ? params.status.join(",") : undefined,
        pageNumber: params.pageNumber,
        pageSize: params.pageSize,
        label: params.label,
        sort: params.sort,
      },
    }),
  get: (auth: Shopper, id: string) => q<Quote>(auth, `/${enc(id)}`),
  create: (auth: Shopper, input: { label?: string; items: { id: string; seller: string; quantity: number }[] }) =>
    q<Quote>(auth, "", {
      method: "POST",
      body: { label: input.label, origin: "Portal", negotiation: { items: input.items } },
    }),
  /** Creates a quote from the shopper's cart (orderForm). `submit` sends it for review in one step. */
  importCart: (auth: Shopper, input: { orderFormId: string; label?: string; description?: string; submit: boolean }) =>
    q<Quote>(auth, "/import", {
      method: "POST",
      body: {
        label: input.label,
        origin: "Portal",
        source: "orderForm",
        content: input.orderFormId,
        submit: input.submit,
        requesterDescription: input.description,
      },
    }),
  update: (auth: Shopper, id: string, patch: { label?: string; negotiation?: { items: { id: string; seller: string; quantity: number }[] } }) =>
    q<Quote>(auth, `/${enc(id)}`, { method: "PATCH", body: patch }),
  submit: (auth: Shopper, id: string) => q<Quote>(auth, `/${enc(id)}/actions/submit`, { method: "POST" }),
  retractToDraft: (auth: Shopper, id: string) => q<Quote>(auth, `/${enc(id)}/actions/retract-to-draft`, { method: "POST" }),
  decline: (auth: Shopper, id: string, reason: string) =>
    q<Quote>(auth, `/${enc(id)}/actions/decline`, { method: "POST", body: { reason } }),
  /** Converts an agreed quote into a locked cart; returns the orderFormId to send to checkout. */
  convert: (auth: Shopper, id: string) => q<{ orderFormId: string }>(auth, `/${enc(id)}/actions/convert`, { method: "POST" }),
  comments: (auth: Shopper, id: string) => q<QuoteComment[] | { items: QuoteComment[] }>(auth, `/${enc(id)}/comments`),
  addComment: (auth: Shopper, id: string, content: string) =>
    q<QuoteComment>(auth, `/${enc(id)}/comments`, { method: "POST", body: { content, visibility: "Public" } }),
};
