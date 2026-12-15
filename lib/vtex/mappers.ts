// Pure mappers from VTEX payloads to the shapes exposed by our GraphQL API.
// Money is always integer cents (the domain convention, see lib/domain/types.ts).
// - Checkout/OMS already return cents.
// - Quotes API, Budgets and Pricing return decimal currency units → converted here.

import type { OrderForm } from "./clients/checkout";
import { hostedCheckoutUrlSafe } from "./checkout-url";
import type { Quote, QuoteComment, QuoteStatus, QuoteSummary } from "./clients/quotes";
import type { SavedCartDocument } from "./saved-carts";

export const toCents = (units: number | string | null | undefined): number => {
  const n = typeof units === "string" ? Number(units) : units;
  return Number.isFinite(n) ? Math.round((n as number) * 100) : 0;
};

// ---------- Cart ----------

export function mapCart(of: OrderForm, account: string, workspace = "master") {
  const items = (of.items ?? []).map((it, index) => ({
    index,
    skuId: it.id,
    productId: it.productId,
    name: it.name,
    skuName: it.skuName ?? null,
    refId: it.refId ?? null,
    seller: it.seller,
    quantity: it.quantity,
    unitPriceCents: it.sellingPrice ?? it.price,
    listPriceCents: it.listPrice,
    totalCents: (it.sellingPrice ?? it.price) * it.quantity,
    unitMultiplier: it.unitMultiplier ?? 1,
    imageUrl: it.imageUrl ?? null,
    detailUrl: it.detailUrl ?? null,
    availability: it.availability ?? null,
  }));
  const tot = (id: string) => of.totalizers?.find((t) => t.id === id)?.value ?? 0;
  return {
    orderFormId: of.orderFormId,
    items,
    itemCount: items.length,
    totalQuantity: items.reduce((s, i) => s + i.quantity, 0),
    subtotalCents: tot("Items"),
    discountsCents: tot("Discounts"),
    shippingCents: tot("Shipping"),
    totalCents: of.value ?? 0,
    messages: (of.messages ?? []).map((m) => m.text),
    checkoutUrl: items.length ? hostedCheckoutUrlSafe(account, of.orderFormId, workspace) : null,
  };
}
export type B2BCart = ReturnType<typeof mapCart>;

// ---------- Quotes ----------

const EDITABLE: QuoteStatus[] = ["Draft"];
const CONVERTIBLE: QuoteStatus[] = ["Draft", "Requested", "Reviewed"];

export function mapQuoteSummary(q: QuoteSummary) {
  return {
    id: q.id,
    label: q.label ?? null,
    status: q.status,
    createdAt: q.createdAt,
    expiresAt: q.expiresAt ?? null,
    lastUpdate: q.lastUpdate ?? null,
    totalCents: toCents(q.amount),
    totalQuantity: q.totalQuantity ?? 0,
  };
}

export function mapQuote(q: Quote, viewerUserId: string) {
  const items = (q.negotiation?.items ?? []).map((it) => {
    const basis = it.charge?.value?.basis?.unitPrice;
    const amount = it.charge?.value?.amount;
    // `amount` is the final charge for the line; derive a unit price from it.
    const unit = amount !== undefined && it.quantity > 0 ? amount / it.quantity : basis ?? 0;
    const listUnit = basis ?? unit;
    const discountPct = listUnit > 0 ? Math.round(((listUnit - unit) / listUnit) * 1000) / 10 : 0;
    return {
      skuId: it.id,
      productId: it.productId ?? null,
      name: it.name ?? null,
      seller: it.seller,
      quantity: it.quantity,
      listUnitPriceCents: toCents(listUnit),
      unitPriceCents: toCents(unit),
      totalCents: toCents(amount ?? unit * it.quantity),
      discountPct: Math.max(0, discountPct),
    };
  });
  const isCreator = q.createdBy === viewerUserId;
  return {
    id: q.id,
    label: q.label ?? null,
    status: q.status,
    description: q.requesterDescription ?? null,
    createdAt: q.createdAt,
    expiresAt: q.expiresAt ?? null,
    lastUpdate: q.lastUpdate ?? null,
    requestedAt: q.requestedAt ?? null,
    reviewedAt: q.reviewedAt ?? null,
    declineReason: q.declineReason ?? null,
    cartId: q.cartId ?? null,
    totalCents: toCents(q.negotiation?.amount),
    totalQuantity: q.negotiation?.totalQuantity ?? items.reduce((s, i) => s + i.quantity, 0),
    items,
    warnings: (q.warnings ?? []).map((w) => w.code),
    isCreator,
    canEdit: isCreator && EDITABLE.includes(q.status),
    canSubmit: isCreator && q.status === "Draft",
    canRetract: isCreator && q.status === "Reviewed",
    canDecline: isCreator && q.status === "Reviewed",
    canConvert: CONVERTIBLE.includes(q.status),
  };
}

export function mapQuoteComment(c: QuoteComment, viewerUserId: string) {
  return {
    id: c.id,
    content: c.content,
    createdAt: c.createdAt,
    authorType: c.authorType,
    mine: c.authorId === viewerUserId,
  };
}

// ---------- Saved carts ----------

export function mapSavedCart(doc: SavedCartDocument, viewerUserId: string) {
  return {
    id: doc.id,
    name: doc.name,
    visibility: doc.visibility,
    isOwner: doc.ownerUserId === viewerUserId,
    ownerEmail: doc.ownerEmail,
    items: doc.items,
    itemCount: doc.items.length,
    totalQuantity: doc.items.reduce((s, i) => s + i.quantity, 0),
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

// ---------- OMS ----------

/** OMS statuses grouped the way the B2B dashboard shows them (reference: getOpenOrders/getPendingOrders). */
export const OPEN_ORDER_STATUSES = [
  "payment-pending",
  "waiting-for-authorization",
  "payment-denied",
  "payment-approved",
  "ready-for-handling",
  "handling",
];
export const PENDING_APPROVAL_STATUS = "waiting-for-authorization";

// Result types re-exported for the UI (lib/graphql/operations.ts).
export type B2BQuoteSummary = ReturnType<typeof mapQuoteSummary>;
export type B2BQuoteComment = ReturnType<typeof mapQuoteComment>;
export type B2BQuote = ReturnType<typeof mapQuote> & { comments: B2BQuoteComment[] };
export type B2BSavedCart = ReturnType<typeof mapSavedCart>;
