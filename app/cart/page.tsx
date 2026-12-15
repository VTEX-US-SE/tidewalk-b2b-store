import Link from "next/link";
import { redirect } from "next/navigation";
import { checkout, clearCart, createQuote, saveCart, updateCartLine } from "@/app/actions";
import { Alert, Badge, Card, PageHeader, btn, input } from "@/components/account/ui";
import { deliveryView, openBalance, priceCart, quotaViolations } from "@/lib/commerce";
import { demo } from "@/lib/data/demo-store";
import { evaluateApproval } from "@/lib/domain/approval";
import { nextTier, normalizeTiers } from "@/lib/domain/pricing";
import { formatUsd } from "@/lib/format";
import { str, type SearchParams } from "@/lib/params";
import { getSession } from "@/lib/session";

export const metadata = { title: "Cart" };

export default async function CartPage({ searchParams }: { searchParams: SearchParams }) {
  const s = await getSession();
  if (!s) redirect("/login");
  if (!s.context) redirect("/assisted");
  const ctx = s.context;
  const sp = await searchParams;
  const lines = demo().carts.get(s.buyer?.id ?? s.user.id) ?? [];
  const priced = await priceCart(ctx, lines);
  const problems = quotaViolations(ctx.organization.id, lines, priced.products);
  const approval = evaluateApproval({ total: priced.total, discountPct: 0 }, ctx.unit);
  const delivery = deliveryView(ctx.unit);
  const credit = ctx.contract.creditLimit - openBalance(ctx.organization.id);

  const qtyByProduct = new Map<string, number>();
  for (const l of lines) qtyByProduct.set(l.productId, (qtyByProduct.get(l.productId) ?? 0) + l.quantity);
  const nudges = [...qtyByProduct].flatMap(([pid, qty]) => {
    const p = priced.products.get(pid);
    const n = p ? nextTier(normalizeTiers(p.prices[ctx.priceList.id] ?? []), qty) : null;
    return p && n ? [{ name: p.name, ...n }] : [];
  });

  return (
    <div data-capability="03">
      <PageHeader
        capability="Capabilities 3, 7 and 10 · Cart, approval preview and fulfillment"
        title="Cart"
        subtitle={<>Buying for <strong>{ctx.unit.name}</strong>, {ctx.organization.name}. Ships from {delivery.homeDc.name} ({delivery.homeDc.city}, {delivery.homeDc.state}), {delivery.eta(delivery.home)}.</>}
        actions={lines.length ? <form action={clearCart}><button className={btn.secondary}>Empty cart</button></form> : null}
      />
      {str(sp.error) ? <Alert tone="red">{str(sp.error)}</Alert> : null}
      {str(sp.reordered) ? <Alert tone="green">Items from order {str(sp.reordered)} were added to the cart.</Alert> : null}

      {lines.length === 0 ? (
        <Card>
          <p className="text-sm text-slate-600">Your cart is empty.</p>
          <div className="mt-3 flex gap-2">
            <Link href="/catalog" className={btn.primary}>Browse the catalog</Link>
            <Link href="/quick-order" className={btn.secondary}>Quick order</Link>
            <Link href="/lists" className={btn.secondary}>Saved carts</Link>
          </div>
        </Card>
      ) : (
        <div className="grid gap-4 xl:grid-cols-[1fr_24rem]">
          <div className="space-y-4">
            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
              <table className="dense w-full text-sm">
                <thead>
                  <tr><th>Item</th><th>SKU</th><th className="num">Qty</th><th className="num">List</th><th className="num">Your price</th><th className="num">Total</th></tr>
                </thead>
                <tbody>
                  {priced.lines.map((l) => (
                    <tr key={l.skuId}>
                      <td>
                        <Link href={`/products/${l.productId}`} className="font-medium hover:underline">{l.productName}</Link>
                        <div className="text-xs text-slate-500">{l.size}</div>
                        {l.tierMinQuantity > 1 ? <Badge tone="green">Tier {l.tierMinQuantity}+ applied</Badge> : null}
                        {priced.products.get(l.productId)?.isNew ? <> <Badge tone="tide">New season</Badge></> : null}
                      </td>
                      <td><code className="text-xs">{l.skuId}</code></td>
                      <td className="num">
                        <form action={updateCartLine} className="flex items-center justify-end gap-1">
                          <input type="hidden" name="skuId" value={l.skuId} />
                          <label className="sr-only" htmlFor={`cq-${l.skuId}`}>Quantity for {l.productName} {l.size}</label>
                          <input id={`cq-${l.skuId}`} name="quantity" type="number" min={0} defaultValue={l.quantity} className={`${input} w-20 py-1 text-right`} />
                          <button className="text-xs text-tide hover:underline">Update</button>
                        </form>
                        <form action={updateCartLine} className="mt-1 text-right">
                          <input type="hidden" name="skuId" value={l.skuId} />
                          <input type="hidden" name="quantity" value="0" />
                          <button className="text-xs text-red-700 hover:underline">Remove</button>
                        </form>
                      </td>
                      <td className="num text-slate-500">{formatUsd(l.listUnitPrice)}</td>
                      <td className="num">{formatUsd(l.unitPrice)}</td>
                      <td className="num font-medium">{formatUsd(l.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {nudges.length ? (
              <Alert tone="blue">
                {nudges.map((n) => (
                  <div key={n.name}>Add {n.missing} more pairs of {n.name} to reach {formatUsd(n.tier.unitPrice)} per pair ({n.tier.minQuantity}+ tier).</div>
                ))}
              </Alert>
            ) : null}
            {problems.length ? (
              <Alert tone="red">
                {problems.map((p) => <div key={p.productId}>{p.productName}: {p.message}</div>)}
              </Alert>
            ) : null}

            <div className="grid gap-4 md:grid-cols-2">
              <Card title="Save cart">
                <form action={saveCart} className="flex gap-2">
                  <label className="sr-only" htmlFor="save-name">Saved cart name</label>
                  <input id="save-name" name="name" placeholder="e.g. Weekly replenishment" className={`${input} flex-1`} />
                  <button className={btn.secondary}>Save</button>
                </form>
              </Card>
              <Card title="Request a quote">
                <form action={createQuote} className="grid gap-2">
                  <label className="text-xs text-slate-600" htmlFor="quote-name">Quote name</label>
                  <input id="quote-name" name="name" placeholder="e.g. Memorial Day floor set" className={input} />
                  <label className="text-xs text-slate-600" htmlFor="quote-disc">Discount you are asking for (%)</label>
                  <input id="quote-disc" name="requestedDiscountPct" type="number" min={0} max={50} step={0.5} defaultValue={10} className={`${input} w-28`} />
                  <label className="text-xs text-slate-600" htmlFor="quote-note">Note to your sales rep</label>
                  <textarea id="quote-note" name="note" rows={2} className={input} />
                  <button className={btn.secondary}>Save cart as quote</button>
                </form>
              </Card>
            </div>
          </div>

          <aside>
            <Card title="Order summary">
              <dl className="grid grid-cols-2 gap-y-1 text-sm">
                <dt className="text-slate-500">List subtotal</dt><dd className="text-right">{formatUsd(priced.subtotal)}</dd>
                <dt className="text-slate-500">Volume discounts</dt><dd className="text-right text-emerald-700">-{formatUsd(priced.discountTotal)}</dd>
                <dt className="font-semibold">Total</dt><dd className="text-right font-semibold">{formatUsd(priced.total)}</dd>
                <dt className="text-slate-500">Shipping</dt><dd className="text-right">Calculated on invoice</dd>
                <dt className="text-slate-500">Available credit</dt><dd className={`text-right ${credit < priced.total ? "text-red-700" : ""}`}>{formatUsd(credit)}</dd>
              </dl>
              {approval.outcome === "pending-approval" ? (
                <p className="mt-3 rounded bg-amber-50 p-2 text-xs text-amber-900">
                  This order will wait for approval: {approval.reasons.join("; ")}.
                </p>
              ) : (
                <p className="mt-3 rounded bg-emerald-50 p-2 text-xs text-emerald-900">
                  Within the unit&apos;s limits ({formatUsd(ctx.unit.approvalLimit)}): auto-approved.
                </p>
              )}
              <form action={checkout} className="mt-3 grid gap-2">
                <label className="text-xs text-slate-600" htmlFor="cc">Cost center</label>
                <select id="cc" name="costCenterId" className={input} required>
                  {ctx.unit.costCenters.map((c) => <option key={c.id} value={c.id}>{c.code} · {c.name}</option>)}
                </select>
                <label className="text-xs text-slate-600" htmlFor="pt">Payment terms</label>
                <select id="pt" name="paymentTerm" className={input}>
                  {ctx.contract.paymentTerms.map((t) => <option key={t}>{t}</option>)}
                </select>
                <button className={btn.primary} disabled={!s.can.buy || problems.length > 0}>
                  {s.isImpersonating ? `Place order for ${s.buyer?.name}` : "Place order"}
                </button>
                {!s.can.buy ? <p className="text-xs text-red-700">Your role can&apos;t place orders.</p> : null}
              </form>
            </Card>
          </aside>
        </div>
      )}
    </div>
  );
}
