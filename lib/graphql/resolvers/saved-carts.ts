import "server-only";

import { BadRequestError } from "@faststore/api";

import { checkout } from "@/lib/vtex/clients/checkout";
import { mapSavedCart } from "@/lib/vtex/mappers";
import {
  createSavedCart,
  deleteSavedCart,
  getSavedCart,
  listSavedCarts,
  updateSavedCart,
  type SavedCartItem,
  type SavedCartVisibility,
} from "@/lib/vtex/saved-carts";

import { cartView, currentOrderForm, forwardSetCookies, requireBuyer, safe, shopperAuth, type Ctx } from "./helpers";

type ItemInput = { skuId: string; quantity: number; seller?: string | null; productId?: string | null; name?: string | null };
const toItems = (items: ItemInput[]): SavedCartItem[] =>
  items.map((i) => ({ skuId: i.skuId, quantity: i.quantity, seller: i.seller || "1", productId: i.productId, name: i.name }));

export const savedCartResolvers = {
  Query: {
    savedCarts: safe("savedCarts", async (_r, _a, ctx: Ctx) => {
      const { shopper } = await requireBuyer(ctx);
      return (await listSavedCarts(shopper)).map((d) => mapSavedCart(d, shopper.userId));
    }),
    savedCart: safe<{ id: string }, unknown>("savedCart", async (_r, { id }, ctx) => {
      const { shopper } = await requireBuyer(ctx);
      return mapSavedCart(await getSavedCart(shopper, id), shopper.userId);
    }),
  },

  Mutation: {
    createSavedCart: safe<
      { name: string; visibility?: SavedCartVisibility | null; fromCurrentCart?: boolean | null; items?: ItemInput[] | null },
      unknown
    >("createSavedCart", async (_r, args, ctx) => {
      const { shopper } = await requireBuyer(ctx);
      let items: SavedCartItem[];
      if (args.items?.length) items = toItems(args.items);
      else if (args.fromCurrentCart !== false) {
        const of = await currentOrderForm(ctx, shopper);
        items = (of.items ?? []).map((i) => ({
          skuId: i.id,
          seller: i.seller,
          quantity: i.quantity,
          productId: i.productId,
          name: i.name,
        }));
      } else throw new BadRequestError("Provide items or fromCurrentCart");
      const doc = await createSavedCart(shopper, { name: args.name, items, visibility: args.visibility ?? "private" });
      return mapSavedCart(doc, shopper.userId);
    }),

    updateSavedCart: safe<
      { id: string; name?: string | null; visibility?: SavedCartVisibility | null; items?: ItemInput[] | null },
      unknown
    >("updateSavedCart", async (_r, args, ctx) => {
      const { shopper } = await requireBuyer(ctx);
      const doc = await updateSavedCart(shopper, args.id, {
        name: args.name ?? undefined,
        visibility: args.visibility ?? undefined,
        items: args.items ? toItems(args.items) : undefined,
      });
      return mapSavedCart(doc, shopper.userId);
    }),

    deleteSavedCart: safe<{ id: string }, boolean>("deleteSavedCart", async (_r, { id }, ctx) => {
      const { shopper } = await requireBuyer(ctx);
      return deleteSavedCart(shopper, id);
    }),

    /** Puts a saved cart's items into the shopper's cart (prices recalculated for the contract). */
    restoreSavedCart: safe<{ id: string; mode?: "MERGE" | "REPLACE" | null }, unknown>(
      "restoreSavedCart",
      async (_r, { id, mode }, ctx) => {
        const { shopper } = await requireBuyer(ctx);
        const saved = await getSavedCart(shopper, id);
        const auth = shopperAuth(shopper);
        const sink = (c: string[]) => forwardSetCookies(ctx, c);
        let of = await currentOrderForm(ctx, shopper);
        if (mode === "REPLACE" && of.items?.length) of = await checkout.removeAll(auth, of.orderFormId, sink);
        of = await checkout.addItems(
          auth,
          of.orderFormId,
          saved.items.map((i) => ({ id: i.skuId, quantity: i.quantity, seller: i.seller })),
          sink,
        );
        return cartView(of);
      },
    ),
  },
};
