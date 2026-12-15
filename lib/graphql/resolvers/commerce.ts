import "server-only";

import { BadRequestError } from "@faststore/api";

import { parseQuickOrder } from "@/lib/domain/quick-order";
import { checkout, type CartItemInput } from "@/lib/vtex/clients/checkout";
import { getContract, priceTablesOf } from "@/lib/vtex/clients/master-data";
import { fixedPrices, toPriceTiers } from "@/lib/vtex/clients/pricing";
import { hostedCheckoutUrl } from "@/lib/vtex/config";
import { vtexFetch, VtexHttpError } from "@/lib/vtex/fetch";
import { OPEN_ORDER_STATUSES, PENDING_APPROVAL_STATUS } from "@/lib/vtex/mappers";

import {
  cartView,
  currentOrderForm,
  forwardSetCookies,
  getShopper,
  requireBuyer,
  safe,
  shopperAuth,
  type Ctx,
} from "./helpers";

const MAX_LINES = 500;
const SKU_ID = /^\d{1,18}$/;

function validateItems(items: { skuId: string; quantity: number; seller?: string | null }[]): CartItemInput[] {
  if (!items.length) throw new BadRequestError("No items");
  if (items.length > MAX_LINES) throw new BadRequestError(`At most ${MAX_LINES} lines per request`);
  return items.map((i) => {
    if (!SKU_ID.test(String(i.skuId))) throw new BadRequestError(`Invalid SKU id "${i.skuId}"`);
    if (!Number.isInteger(i.quantity) || i.quantity < 1 || i.quantity > 100_000) {
      throw new BadRequestError(`Invalid quantity for SKU ${i.skuId}`);
    }
    return { id: String(i.skuId), quantity: i.quantity, seller: i.seller || "1" };
  });
}

/** Resolves a SKU reference code (RefId, e.g. TW-HAR-BLK-M9) to the VTEX SKU id. */
async function skuIdByRefId(refId: string): Promise<string | null> {
  try {
    const id = await vtexFetch<string | number>({
      base: "commerce",
      path: `/api/catalog_system/pvt/sku/stockkeepingunitidbyrefid/${encodeURIComponent(refId)}`,
      auth: { kind: "appKey" },
    });
    return id ? String(id) : null;
  } catch (err) {
    if (err instanceof VtexHttpError && err.status === 404) return null;
    throw err;
  }
}

async function countUserOrders(ctx: Ctx, statuses: string[]): Promise<number> {
  const shopper = await getShopper(ctx);
  const res = await vtexFetch<{ paging?: { total?: number } }>({
    base: "commerce",
    path: "/api/oms/user/orders",
    query: { page: 1, per_page: 1, status: statuses.join(",") },
    auth: shopperAuth(shopper),
  });
  return res?.paging?.total ?? 0;
}

export const commerceResolvers = {
  Query: {
    cart: safe("cart", async (_r, _a, ctx: Ctx) => {
      const shopper = await getShopper(ctx);
      return cartView(await currentOrderForm(ctx, shopper));
    }),

    b2bOrderStats: safe("b2bOrderStats", async (_r, _a, ctx: Ctx) => {
      const [open, pendingApproval] = await Promise.all([
        countUserOrders(ctx, OPEN_ORDER_STATUSES),
        countUserOrders(ctx, [PENDING_APPROVAL_STATUS]),
      ]);
      return { open, pendingApproval };
    }),

    priceTiers: safe<{ skuIds: string[] }, unknown>("priceTiers", async (_r, { skuIds }, ctx) => {
      const { shopper } = await requireBuyer(ctx);
      const ids = [...new Set(skuIds)].filter((id) => SKU_ID.test(id)).slice(0, 50);
      // Price tables come from the shopper's OWN contract, never from arguments.
      const tables = priceTablesOf(await getContract(shopper.contractId));
      const table = tables[0] ?? null;
      if (!table) return ids.map((skuId) => ({ skuId, priceTable: null, tiers: [] }));
      return Promise.all(
        ids.map(async (skuId) => ({ skuId, priceTable: table, tiers: toPriceTiers(await fixedPrices(skuId, table)) })),
      );
    }),
  },

  Mutation: {
    cartAddItems: safe<{ items: { skuId: string; quantity: number; seller?: string }[] }, unknown>(
      "cartAddItems",
      async (_r, { items }, ctx) => {
        const shopper = await getShopper(ctx);
        const valid = validateItems(items);
        const of = await currentOrderForm(ctx, shopper);
        return cartView(
          await checkout.addItems(shopperAuth(shopper), of.orderFormId, valid, (c) => forwardSetCookies(ctx, c)),
        );
      },
    ),

    cartUpdateItems: safe<{ items: { index: number; quantity: number }[] }, unknown>(
      "cartUpdateItems",
      async (_r, { items }, ctx) => {
        const shopper = await getShopper(ctx);
        for (const i of items) {
          if (!Number.isInteger(i.index) || i.index < 0) throw new BadRequestError("Invalid item index");
          if (!Number.isInteger(i.quantity) || i.quantity < 0 || i.quantity > 100_000) {
            throw new BadRequestError("Invalid quantity");
          }
        }
        const of = await currentOrderForm(ctx, shopper);
        return cartView(
          await checkout.updateItems(shopperAuth(shopper), of.orderFormId, items, (c) => forwardSetCookies(ctx, c)),
        );
      },
    ),

    cartClear: safe("cartClear", async (_r, _a, ctx: Ctx) => {
      const shopper = await getShopper(ctx);
      const of = await currentOrderForm(ctx, shopper);
      return cartView(await checkout.removeAll(shopperAuth(shopper), of.orderFormId, (c) => forwardSetCookies(ctx, c)));
    }),

    quickOrder: safe<{ text: string }, unknown>("quickOrder", async (_r, { text }, ctx) => {
      const shopper = await getShopper(ctx);
      if (typeof text !== "string" || text.length > 200_000) throw new BadRequestError("Input too large");
      const parsed = parseQuickOrder(text);
      const errors = parsed.errors.map((e) => ({ line: e.line, sku: null as string | null, message: e.message }));
      if (parsed.rows.length > MAX_LINES) throw new BadRequestError(`At most ${MAX_LINES} lines per order`);

      const resolved: CartItemInput[] = [];
      await Promise.all(
        parsed.rows.map(async (row) => {
          const skuId = SKU_ID.test(row.sku) ? row.sku : await skuIdByRefId(row.sku);
          if (!skuId) errors.push({ line: row.line, sku: row.sku, message: `SKU "${row.sku}" was not found` });
          else resolved.push({ id: skuId, quantity: row.quantity, seller: "1" });
        }),
      );
      errors.sort((a, b) => a.line - b.line);
      if (!resolved.length) return { cart: null, added: 0, errors };

      const of = await currentOrderForm(ctx, shopper);
      const after = await checkout.addItems(shopperAuth(shopper), of.orderFormId, resolved, (c) => forwardSetCookies(ctx, c));
      return { cart: cartView(after), added: resolved.length, errors };
    }),

    checkoutHandoff: safe("checkoutHandoff", async (_r, _a, ctx: Ctx) => {
      const shopper = await getShopper(ctx);
      const of = await currentOrderForm(ctx, shopper);
      if (!of.items?.length) throw new BadRequestError("The cart is empty");
      return { orderFormId: of.orderFormId, checkoutUrl: hostedCheckoutUrl(of.orderFormId) };
    }),
  },
};
