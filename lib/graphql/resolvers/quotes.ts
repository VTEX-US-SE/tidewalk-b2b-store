import "server-only";

import { BadRequestError, NotFoundError } from "@faststore/api";

import { QUOTE_STATUSES, quotes, type Quote, type QuoteStatus } from "@/lib/vtex/clients/quotes";
import { hostedCheckoutUrl } from "@/lib/vtex/config";
import { mapQuote, mapQuoteComment, mapQuoteSummary } from "@/lib/vtex/mappers";

import { currentOrderForm, forwardSetCookies, requireBuyer, safe, shopperAuth, type Ctx } from "./helpers";

// B2B Buyer Portal Quotes API, called as the shopper (Buyer role).
// The Quotes API lets any authenticated user READ any quote of the account, so
// every read here is checked against the shopper's own contract (customerId).

const UUID = /^[0-9a-f-]{36}$/i;
const MAX_LABEL = 200;

function parseStatuses(input?: string[] | null): QuoteStatus[] | undefined {
  if (!input?.length) return undefined;
  const bad = input.filter((s) => !(QUOTE_STATUSES as readonly string[]).includes(s));
  if (bad.length) throw new BadRequestError(`Invalid quote status: ${bad.join(", ")}`);
  return input as QuoteStatus[];
}

function cleanLabel(label: string): string {
  const l = String(label ?? "").trim().slice(0, MAX_LABEL);
  if (!l) throw new BadRequestError("Label is required");
  return l;
}

function cleanItems(items: { skuId: string; quantity: number; seller?: string | null }[]) {
  if (!items?.length) throw new BadRequestError("A quote needs at least one item");
  return items.map((i) => {
    if (!/^\d{1,18}$/.test(String(i.skuId))) throw new BadRequestError(`Invalid SKU id "${i.skuId}"`);
    if (!Number.isInteger(i.quantity) || i.quantity < 1) throw new BadRequestError(`Invalid quantity for SKU ${i.skuId}`);
    return { id: String(i.skuId), seller: i.seller || "1", quantity: i.quantity };
  });
}

/** Loads a quote and ensures it belongs to the shopper's organization. */
async function ownQuote(ctx: Ctx, id: string): Promise<{ quote: Quote; userId: string; auth: ReturnType<typeof shopperAuth> }> {
  if (!UUID.test(id)) throw new NotFoundError("Quote not found");
  const { shopper } = await requireBuyer(ctx);
  const auth = shopperAuth(shopper);
  const quote = await quotes.get(auth, id);
  const customerId = quote?.negotiation?.customer?.id;
  // Same error for "missing" and "other organization" so ids cannot be probed.
  if (!quote || (customerId && customerId !== shopper.contractId) || (!customerId && quote.createdBy !== shopper.userId)) {
    throw new NotFoundError("Quote not found");
  }
  return { quote, userId: shopper.userId, auth };
}

async function withComments(q: Quote, userId: string, auth: ReturnType<typeof shopperAuth>) {
  const raw = await quotes.comments(auth, q.id).catch(() => []);
  const list = Array.isArray(raw) ? raw : raw?.items ?? [];
  return { ...mapQuote(q, userId), comments: list.map((c) => mapQuoteComment(c, userId)) };
}

export const quoteResolvers = {
  Query: {
    quotes: safe<{ status?: string[] | null; page?: number | null; pageSize?: number | null; label?: string | null }, unknown>(
      "quotes",
      async (_r, args, ctx) => {
        const { shopper } = await requireBuyer(ctx);
        const page = Math.max(1, args.page ?? 1);
        const pageSize = Math.min(100, Math.max(1, args.pageSize ?? 25));
        const res = await quotes.list(shopperAuth(shopper), {
          customerId: shopper.contractId,
          status: parseStatuses(args.status),
          pageNumber: page,
          pageSize,
          label: args.label ?? undefined,
        });
        return {
          items: (res?.items ?? [])
            // Defense in depth: drop anything outside the organization.
            .filter((q) => !q.customerId || q.customerId === shopper.contractId)
            .map(mapQuoteSummary),
          total: res?.totalItems ?? 0,
          page,
          pageSize,
        };
      },
    ),

    quote: safe<{ id: string }, unknown>("quote", async (_r, { id }, ctx) => {
      const { quote, userId, auth } = await ownQuote(ctx, id);
      return withComments(quote, userId, auth);
    }),

    /**
     * Override of FastStore's native `listUserQuotes`, which lists every quote of
     * the account. Same contract, scoped to the shopper's organization.
     */
    listUserQuotes: safe<{ page?: number; perPage?: number; status?: string[]; label?: string }, unknown>(
      "listUserQuotes",
      async (_r, args, ctx) => {
        const { shopper } = await requireBuyer(ctx);
        const page = Math.max(1, args.page ?? 1);
        const perPage = Math.min(100, Math.max(1, args.perPage ?? 25));
        const res = await quotes.list(shopperAuth(shopper), {
          customerId: shopper.contractId,
          status: parseStatuses(args.status),
          pageNumber: page,
          pageSize: perPage,
          label: args.label ?? undefined,
        });
        return {
          list: (res?.items ?? [])
            .filter((q) => !q.customerId || q.customerId === shopper.contractId)
            .map((q) => ({
              id: q.id,
              status: q.status,
              label: q.label ?? null,
              createdAt: q.createdAt,
              expiresAt: q.expiresAt ?? "",
              amount: q.amount ?? 0,
              createdBy: q.createdBy ?? null,
            })),
          paging: { total: res?.totalItems ?? 0, currentPage: page, perPage },
        };
      },
    ),
  },

  Mutation: {
    requestQuoteFromCart: safe<{ label: string; description?: string | null; submit?: boolean | null }, unknown>(
      "requestQuoteFromCart",
      async (_r, args, ctx) => {
        const { shopper } = await requireBuyer(ctx);
        const auth = shopperAuth(shopper);
        const of = await currentOrderForm(ctx, shopper);
        if (!of.items?.length) throw new BadRequestError("The cart is empty");
        const q = await quotes.importCart(auth, {
          orderFormId: of.orderFormId,
          label: cleanLabel(args.label),
          description: args.description?.slice(0, 2000) ?? undefined,
          submit: args.submit !== false,
        });
        return withComments(q, shopper.userId, auth);
      },
    ),

    createQuote: safe<{ label: string; items: { skuId: string; quantity: number; seller?: string }[] }, unknown>(
      "createQuote",
      async (_r, args, ctx) => {
        const { shopper } = await requireBuyer(ctx);
        const auth = shopperAuth(shopper);
        const q = await quotes.create(auth, { label: cleanLabel(args.label), items: cleanItems(args.items) });
        return withComments(q, shopper.userId, auth);
      },
    ),

    updateQuote: safe<{ id: string; label?: string | null; items?: { skuId: string; quantity: number; seller?: string }[] | null }, unknown>(
      "updateQuote",
      async (_r, args, ctx) => {
        const { quote, userId, auth } = await ownQuote(ctx, args.id);
        const patch: Parameters<typeof quotes.update>[2] = {};
        if (args.label != null) patch.label = cleanLabel(args.label);
        if (args.items) patch.negotiation = { items: cleanItems(args.items) };
        const q = await quotes.update(auth, quote.id, patch);
        return withComments(q, userId, auth);
      },
    ),

    submitQuote: safe<{ id: string }, unknown>("submitQuote", async (_r, { id }, ctx) => {
      const { quote, userId, auth } = await ownQuote(ctx, id);
      return withComments(await quotes.submit(auth, quote.id), userId, auth);
    }),

    retractQuote: safe<{ id: string }, unknown>("retractQuote", async (_r, { id }, ctx) => {
      const { quote, userId, auth } = await ownQuote(ctx, id);
      return withComments(await quotes.retractToDraft(auth, quote.id), userId, auth);
    }),

    declineQuote: safe<{ id: string; reason: string }, unknown>("declineQuote", async (_r, { id, reason }, ctx) => {
      const r = String(reason ?? "").trim().slice(0, 2000);
      if (!r) throw new BadRequestError("A reason is required");
      const { quote, userId, auth } = await ownQuote(ctx, id);
      return withComments(await quotes.decline(auth, quote.id, r), userId, auth);
    }),

    addQuoteComment: safe<{ id: string; content: string }, unknown>("addQuoteComment", async (_r, { id, content }, ctx) => {
      const text = String(content ?? "").trim().slice(0, 4000);
      if (!text) throw new BadRequestError("Comment is empty");
      const { quote, userId, auth } = await ownQuote(ctx, id);
      return mapQuoteComment(await quotes.addComment(auth, quote.id, text), userId);
    }),

    convertQuoteToCart: safe<{ id: string }, unknown>("convertQuoteToCart", async (_r, { id }, ctx) => {
      const { quote, auth } = await ownQuote(ctx, id);
      const { orderFormId } = await quotes.convert(auth, quote.id);
      // Point the shopper's checkout cookie at the locked quote cart.
      forwardSetCookies(ctx, [`checkout.vtex.com=__ofid=${orderFormId}; Path=/; Max-Age=2592000; SameSite=Lax; Secure`]);
      return { orderFormId, checkoutUrl: hostedCheckoutUrl(orderFormId) };
    }),
  },
};

