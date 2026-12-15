import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { addSizeRun, addSizeRunToList, addSizeRunToQuote, toggleWishlist } from "@/app/actions";
import { SizeMatrix } from "@/components/SizeMatrix";
import { Alert, Badge, Card, PageHeader, SourceNote, Stars, btn } from "@/components/ui";
import { catalogQuery, deliveryView, quotaFor, repForOrganization } from "@/lib/commerce";
import { getData } from "@/lib/data";
import { demo } from "@/lib/data/demo-store";
import { normalizeTiers, tierSavingsPct } from "@/lib/domain/pricing";
import { formatDate, formatUsd } from "@/lib/format";
import { str, type IdParams, type SearchParams } from "@/lib/params";
import { getSession } from "@/lib/session";
import { distributionCenters } from "@/lib/mock/seed";

export default async function ProductPage({ params, searchParams }: { params: IdParams; searchParams: SearchParams }) {
  const s = await getSession();
  if (!s) redirect("/login");
  if (!s.context) redirect("/assisted");
  const ctx = s.context;
  const { id } = await params;
  const sp = await searchParams;
  const res = await getData().getProduct(decodeURIComponent(id), catalogQuery(ctx));
  const p = res.product;
  if (!p) notFound();

  const tiers = normalizeTiers(p.prices[ctx.priceList.id] ?? []);
  const delivery = deliveryView(ctx.unit);
  const rep = repForOrganization(ctx.organization.id);
  const quota = p.isNew && rep ? quotaFor(rep.id, p.id) : null;
  const owner = s.buyer?.id ?? s.user.id;
  const inCart = (demo().carts.get(owner) ?? []).filter((l) => l.productId === p.id).reduce((n, l) => n + l.quantity, 0);
  const fav = demo().wishlists.get(owner)?.has(p.id) ?? false;
  const totals = { east: p.skus.reduce((n, k) => n + k.stock.east, 0), west: p.skus.reduce((n, k) => n + k.stock.west, 0) };

  return (
    <>
      <nav aria-label="Breadcrumb" className="mb-2 text-sm text-slate-500">
        <Link href="/catalog" className="hover:underline">Catalog</Link> /{" "}
        <Link href={`/catalog?category=${encodeURIComponent(p.category)}`} className="hover:underline">{p.category}</Link>
        {p.subcategory ? <> / {p.subcategory}</> : null}
      </nav>
      <PageHeader
        capability="Capability 3 · Find and buy"
        title={p.name}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <Stars rating={p.rating} count={p.reviewCount} />
            {p.isNew ? <Badge tone="tide">New season</Badge> : null}
            <span>Case pack {p.casePack}</span>
            <span>· {p.colors.join(", ")}</span>
          </span>
        }
        actions={
          <form action={toggleWishlist}>
            <input type="hidden" name="productId" value={p.id} />
            <button className={btn.secondary} aria-pressed={fav}>{fav ? "♥ In favorites" : "♡ Add to favorites"}</button>
          </form>
        }
      />
      {str(sp.added) ? <Alert tone="green">Added {str(sp.added)} units to the cart. <Link href="/cart" className={btn.link}>Go to cart</Link></Alert> : null}
      {str(sp.listed) ? <Alert tone="green">Saved to the list &quot;{str(sp.listed)}&quot;. <Link href="/lists" className={btn.link}>View lists</Link></Alert> : null}
      {str(sp.error) ? <Alert tone="red">{str(sp.error)}</Alert> : null}

      <div className="grid gap-4 xl:grid-cols-[1fr_22rem]">
        <div className="space-y-4">
          <Card title="Order by size run">
            <SizeMatrix
              productId={p.id}
              skus={p.skus}
              tiers={tiers}
              casePack={p.casePack}
              inCart={inCart}
              homeDc={delivery.home}
              quotaRemaining={quota ? quota.remaining : null}
              actions={{ cart: addSizeRun, quote: addSizeRunToQuote, list: addSizeRunToList }}
              canBuy={s.can.buy}
            />
          </Card>
          <Card title="Description">
            <p className="text-sm">{p.description}</p>
          </Card>
          <Card title={`Ratings and reviews (${p.reviewCount})`}>
            {p.reviews?.length ? (
              <ul className="divide-y divide-slate-100">
                {p.reviews.map((r, i) => (
                  <li key={i} className="py-3 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <Stars rating={r.rating} count={1} />
                      <strong>{r.title}</strong>
                    </div>
                    <p className="mt-1">{r.text}</p>
                    <p className="mt-1 text-xs text-slate-500">{r.author}, {r.location} · {formatDate(r.date)}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-600">No reviews yet.</p>
            )}
          </Card>
        </div>

        <aside className="space-y-4">
          <Card title="Your price">
            <dl className="grid grid-cols-2 gap-y-1 text-sm">
              <dt className="text-slate-500">Net (1+ pairs)</dt><dd className="text-right font-semibold">{tiers[0] ? formatUsd(tiers[0].unitPrice) : "n/a"}</dd>
              <dt className="text-slate-500">MSRP</dt><dd className="text-right">{p.msrp ? formatUsd(p.msrp) : "n/a"}</dd>
              <dt className="text-slate-500">Margin at MSRP</dt><dd className="text-right">{p.msrp && tiers[0] ? `${Math.round((1 - tiers[0].unitPrice / p.msrp) * 100)}%` : "n/a"}</dd>
              <dt className="text-slate-500">Price list</dt><dd className="text-right">{ctx.priceList.name}</dd>
            </dl>
            <table className="dense mt-3 w-full text-sm">
              <caption className="mb-1 text-left text-xs font-semibold text-slate-600">Volume pricing (all colors and sizes of the style count)</caption>
              <thead><tr><th>Pairs</th><th className="num">Unit</th><th className="num">Save</th></tr></thead>
              <tbody>
                {tiers.map((t, i) => (
                  <tr key={t.minQuantity}>
                    <td>{t.minQuantity}{tiers[i + 1] ? `-${tiers[i + 1].minQuantity - 1}` : "+"}</td>
                    <td className="num">{formatUsd(t.unitPrice)}</td>
                    <td className="num">{i === 0 ? "" : `${tierSavingsPct(tiers, t)}%`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          <Card title="Availability">
            <table className="dense w-full text-sm">
              <thead><tr><th>Distribution center</th><th className="num">Units</th><th>ETA to {ctx.unit.address.city}</th></tr></thead>
              <tbody>
                {distributionCenters.map((dc) => {
                  const key = dc.serves === "West" ? "west" : "east";
                  return (
                    <tr key={dc.id}>
                      <td>
                        {dc.city}, {dc.state}
                        {key === delivery.home ? <> <Badge tone="tide">Your DC</Badge></> : null}
                      </td>
                      <td className="num">{totals[key].toLocaleString("en-US")}</td>
                      <td>{delivery.eta(key)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>

          {quota ? (
            <Card title="New-product allocation">
              <p className="text-sm">
                {rep?.name} has <strong>{quota.remaining}</strong> of {quota.allocated} pairs left for their customers this season
                ({quota.used} used). Orders above the remainder are blocked.
              </p>
              <div className="mt-2 h-2 rounded bg-slate-100" role="progressbar" aria-valuemin={0} aria-valuemax={quota.allocated} aria-valuenow={quota.used} aria-label="Allocation used">
                <div className={`h-2 rounded ${quota.remaining === 0 ? "bg-red-500" : "bg-tide"}`} style={{ width: `${quota.allocated ? Math.min(100, (quota.used / quota.allocated) * 100) : 100}%` }} />
              </div>
            </Card>
          ) : null}
          <SourceNote source={res.source} error={res.error} />
        </aside>
      </div>
    </>
  );
}
