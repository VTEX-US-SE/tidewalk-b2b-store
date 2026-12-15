import Link from "next/link";
import { checkout, createQuote, saveCart } from "@/app/actions";
import { b2bGate, BffProblem, Empty, read, usd } from "@/components/account/B2bState";
import { Alert, Card, PageHeader, btn, input } from "@/components/account/ui";
import { str, type SearchParams } from "@/lib/params";

export const metadata = { title: "Cart" };

export default async function CartPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const quoteId = str(sp.quoteId);
  const header = (
    <PageHeader
      capability="Capabilities 3, 5 and 7 · Cart, quote and checkout"
      title="Cart"
      subtitle="Contract prices and volume discounts from VTEX. Save it, turn it into a quote, or place the order; buying policies may hold it for approval."
    />
  );
  const g = await b2bGate("your cart");
  if (!g.ok) return <div data-capability="03">{header}{g.view}</div>;
  const { session, bff } = g;
  const unitId = session.me.orgUnit?.id ?? "";
  const [cart, addresses, costCenters] = await Promise.all([
    read(() => bff.getCart()),
    read(() => (unitId ? bff.listAddresses(unitId) : Promise.resolve([]))),
    read(() => (unitId ? bff.listCostCenters(unitId) : Promise.resolve([]))),
  ]);
  const payment = [...(session.bffContract?.paymentMethods ?? []), ...(session.bffContract?.paymentTerms ?? [])];

  return (
    <div data-capability="03">
      {header}
      {str(sp.error) ? <Alert tone="red">{str(sp.error)}</Alert> : null}
      {str(sp.added) ? <Alert tone="green">Added {str(sp.added)} units to the cart.</Alert> : null}
      {quoteId ? <Alert tone="blue">This cart holds the accepted quote {quoteId}; its prices are locked.</Alert> : null}
      {cart.data === null ? <BffProblem message={cart.error ?? ""} /> : cart.data.items.length === 0 ? (
        <Empty>Your cart is empty. <Link href="/catalog" className={btn.link}>Browse the catalog</Link> or use <Link href="/quick-order" className={btn.link}>Quick order</Link>.</Empty>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
          <div className="space-y-4">
            <table className="dense w-full">
              <thead><tr><th>Item</th><th>SKU</th><th className="num">Qty</th><th className="num">List</th><th className="num">Your price</th><th className="num">Total</th></tr></thead>
              <tbody>
                {cart.data.items.map((l) => (
                  <tr key={l.skuId}>
                    <td><Link href={`/products/${encodeURIComponent(l.productId)}`} className="hover:underline">{l.name}</Link></td>
                    <td>{l.skuId}</td>
                    <td className="num">{l.quantity}</td>
                    <td className="num text-[var(--tw-muted)] line-through">{l.listUnitPriceCents > l.unitPriceCents ? usd(l.listUnitPriceCents) : ""}</td>
                    <td className="num">{usd(l.unitPriceCents)}</td>
                    <td className="num font-semibold">{usd(l.totalCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="grid gap-4 md:grid-cols-2">
              <Card title="Save cart">
                <form action={saveCart} className="flex gap-2">
                  <label className="sr-only" htmlFor="cart-name">Name</label>
                  <input id="cart-name" name="name" placeholder="e.g. Weekly replenishment" className={`${input} flex-1`} />
                  <button className={btn.secondary}>Save</button>
                </form>
              </Card>
              <Card title="Request a quote">
                <form action={createQuote} className="space-y-2">
                  <label className="block text-sm">Quote name<input name="name" className={`${input} mt-1 w-full`} placeholder="e.g. Memorial Day floor set" /></label>
                  <label className="block text-sm">Discount you are asking for (%)<input name="requestedDiscountPct" type="number" min={0} max={90} step={0.5} defaultValue={0} className={`${input} mt-1 w-24`} /></label>
                  <label className="block text-sm">Note to your sales rep<textarea name="note" rows={2} className={`${input} mt-1 w-full`} /></label>
                  <button className={`${btn.secondary} w-full`}>Save cart as quote</button>
                </form>
              </Card>
            </div>
          </div>
          <Card title="Order summary">
            <dl className="grid grid-cols-[1fr_auto] gap-y-1 text-sm">
              <dt>Subtotal</dt><dd className="text-right">{usd(cart.data.subtotalCents)}</dd>
              <dt>Discounts</dt><dd className="text-right">-{usd(cart.data.discountCents)}</dd>
              <dt className="font-bold">Total</dt><dd className="text-right font-bold">{usd(cart.data.totalCents)}</dd>
            </dl>
            <form action={checkout} className="mt-4 space-y-2">
              <input type="hidden" name="quoteId" value={quoteId} />
              <label className="block text-sm">Ship to
                <select name="addressId" required className={`${input} mt-1 w-full`}>
                  {(addresses.data ?? []).map((a) => <option key={a.id} value={a.id}>{a.name} · {a.city}, {a.state} {a.zip}</option>)}
                </select>
              </label>
              {(costCenters.data ?? []).length ? (
                <label className="block text-sm">Cost center
                  <select name="costCenterId" className={`${input} mt-1 w-full`}>
                    {(costCenters.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.code} · {c.name}</option>)}
                  </select>
                </label>
              ) : null}
              <label className="block text-sm">Payment
                <select name="paymentMethod" required className={`${input} mt-1 w-full`}>
                  {payment.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </label>
              <label className="block text-sm">PO number (optional)<input name="poNumber" className={`${input} mt-1 w-full`} /></label>
              {addresses.data === null ? <BffProblem message={addresses.error ?? ""} /> : null}
              <button className={`${btn.primary} w-full`} disabled={!addresses.data?.length || !payment.length}>
                {session.me.actingAs ? `Place order for ${session.me.actingAs.name}` : "Place order"}
              </button>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
