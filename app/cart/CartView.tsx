"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { QuantityStepper } from "@/components/store/AddToCart";
import { btn, Card, EmptyState } from "@/components/store/ui";
import { gql, GraphQLRequestError } from "@/lib/graphql/client";
import {
  CART_CLEAR_MUTATION,
  CART_UPDATE_MUTATION,
  CREATE_SAVED_CART_MUTATION,
  REQUEST_QUOTE_FROM_CART_MUTATION,
  type B2BCart,
} from "@/lib/graphql/operations";
import { formatCents } from "@/lib/store/product";

export function CartView({ initial }: { initial: B2BCart }) {
  const router = useRouter();
  const [cart, setCart] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [quoteOpen, setQuoteOpen] = useState(false);

  async function act<T>(key: string, fn: () => Promise<T>) {
    setBusy(key);
    setMsg(null);
    try {
      return await fn();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof GraphQLRequestError ? err.message : "Something went wrong." });
    } finally {
      setBusy(null);
    }
  }

  const update = (index: number, quantity: number) =>
    act(`line-${index}`, async () => {
      const { cartUpdateItems } = await gql<{ cartUpdateItems: B2BCart }>(CART_UPDATE_MUTATION, { items: [{ index, quantity }] });
      setCart(cartUpdateItems);
      router.refresh();
    });

  if (!cart.items.length) {
    return (
      <EmptyState
        title="Your cart is empty"
        action={
          <div className="flex justify-center gap-2">
            <Link href="/quick-order" className={btn.primary}>
              Quick order
            </Link>
            <Link href="/lists" className={btn.secondary}>
              Reorder a saved cart
            </Link>
          </div>
        }
      >
        Add products from the catalog, paste SKUs in quick order, or restore a saved cart.
      </EmptyState>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <Card>
        <ul>
          {cart.items.map((it) => (
            <li key={`${it.skuId}-${it.index}`} className="flex flex-col gap-4 border-b border-line p-4 last:border-0 sm:flex-row sm:items-center">
              <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-md bg-[#f4f1ea]">
                {it.imageUrl && <Image src={it.imageUrl.replace(/^http:/, "https:")} alt="" fill sizes="80px" className="object-contain p-1" />}
              </div>
              <div className="min-w-0 flex-1">
                <Link href={it.detailUrl ?? "#"} className="font-medium text-ink hover:text-brand">
                  {it.name}
                </Link>
                <p className="mt-0.5 text-xs text-muted">
                  SKU {it.skuId}
                  {it.refId ? ` · Ref ${it.refId}` : ""}
                  {it.unitMultiplier > 1 ? ` · Case of ${it.unitMultiplier}` : ""}
                </p>
                <p className="mt-1 text-sm">
                  {formatCents(it.unitPriceCents)} <span className="text-muted">/ unit</span>
                  {it.listPriceCents > it.unitPriceCents && <span className="ml-2 text-xs text-subtle line-through">{formatCents(it.listPriceCents)}</span>}
                </p>
              </div>
              <div className="flex items-center gap-4">
                <QuantityStepper
                  value={it.quantity}
                  step={it.unitMultiplier > 1 ? it.unitMultiplier : 1}
                  min={0}
                  label={`${it.name} quantity`}
                  onChange={(n) => n !== it.quantity && update(it.index, n)}
                />
                <p className="w-24 text-right font-semibold text-ink">{formatCents(it.totalCents)}</p>
                <button onClick={() => update(it.index, 0)} disabled={!!busy} className="text-xs text-danger hover:underline">
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap justify-between gap-2 border-t border-line p-4">
          <button
            disabled={!!busy}
            onClick={() =>
              act("clear", async () => {
                if (!window.confirm("Remove all items from the cart?")) return;
                const { cartClear } = await gql<{ cartClear: B2BCart }>(CART_CLEAR_MUTATION);
                setCart(cartClear);
                router.refresh();
              })
            }
            className={btn.danger}
          >
            Empty cart
          </button>
          <button
            disabled={!!busy}
            onClick={() =>
              act("save", async () => {
                const name = window.prompt("Name for this saved cart", `Cart ${new Date().toLocaleDateString("en-US")}`);
                if (!name) return;
                await gql(CREATE_SAVED_CART_MUTATION, { name, visibility: "private", fromCurrentCart: true });
                setMsg({ ok: true, text: `Saved as "${name}". Find it in Saved carts.` });
              })
            }
            className={btn.secondary}
          >
            {busy === "save" ? "Saving…" : "Save as saved cart"}
          </button>
        </div>
      </Card>

      <div className="space-y-4">
        <Card className="p-5">
          <h2 className="font-display text-lg text-ink">Order summary</h2>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted">Subtotal ({cart.totalQuantity} units)</dt>
              <dd>{formatCents(cart.subtotalCents)}</dd>
            </div>
            {cart.discountsCents !== 0 && (
              <div className="flex justify-between text-success">
                <dt>Discounts</dt>
                <dd>{formatCents(cart.discountsCents)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-muted">Shipping</dt>
              <dd>{cart.shippingCents ? formatCents(cart.shippingCents) : "Calculated at checkout"}</dd>
            </div>
            <div className="flex justify-between border-t border-line pt-3 text-base font-semibold text-ink">
              <dt>Total</dt>
              <dd>{formatCents(cart.totalCents)}</dd>
            </div>
          </dl>
          {cart.messages.length > 0 && (
            <ul className="mt-4 space-y-1 rounded-md bg-warning-bg p-3 text-xs text-warning">
              {cart.messages.map((m, i) => (
                <li key={i}>{m}</li>
              ))}
            </ul>
          )}
          {/* Route handler that 302s to the VTEX hosted checkout: needs a full navigation, not <Link>. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/api/checkout" className={`${btn.primary} mt-5 h-12 w-full`}>
            Proceed to checkout
          </a>
          <p className="mt-2 text-center text-xs text-muted">Secure VTEX checkout · net terms and promissory note available</p>
        </Card>
        <Card className="p-5">
          <h2 className="font-display text-lg text-ink">Need a better price?</h2>
          <p className="mt-1 text-sm text-muted">Send this cart to your sales rep as a quote request.</p>
          {quoteOpen ? (
            <form
              className="mt-3 space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                act("quote", async () => {
                  const { requestQuoteFromCart } = await gql<{ requestQuoteFromCart: { id: string } }>(REQUEST_QUOTE_FROM_CART_MUTATION, {
                    label: String(fd.get("label")),
                    description: String(fd.get("description") ?? "") || null,
                    submit: true,
                  });
                  router.push(`/quotes/${requestQuoteFromCart.id}`);
                });
              }}
            >
              <input name="label" required placeholder="Quote name" className="h-10 w-full rounded-md border border-[#ccc] px-3 text-sm focus:border-brand focus:outline-none" />
              <textarea name="description" rows={3} placeholder="Notes for your rep (volumes, delivery dates…)" className="w-full rounded-md border border-[#ccc] p-3 text-sm focus:border-brand focus:outline-none" />
              <button disabled={!!busy} className={`${btn.primary} w-full`}>
                {busy === "quote" ? "Sending…" : "Send quote request"}
              </button>
            </form>
          ) : (
            <button onClick={() => setQuoteOpen(true)} className={`${btn.secondary} mt-3 w-full`}>
              Request a quote
            </button>
          )}
        </Card>
        {msg && (
          <p role="status" className={`text-sm ${msg.ok ? "text-success" : "text-danger"}`}>
            {msg.text}
          </p>
        )}
      </div>
    </div>
  );
}
