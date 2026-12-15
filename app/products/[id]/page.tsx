import Link from "next/link";
import { notFound } from "next/navigation";
import { addSizeRun, addSizeRunToList, addSizeRunToQuote, toggleWishlist } from "@/app/actions";
import { B2bProductTile } from "@/components/b2b/B2bProductTile";
import { PdpBuyBox } from "@/components/b2b/PdpBuyBox";
import { ProductGallery } from "@/components/b2b/ProductGallery";
import { galleryOf, netOf, swatchOf, tiersOf } from "@/components/b2b/product-view";
import { catalogHref } from "@/components/b2b/site-nav";
import { SizeMatrix } from "@/components/SizeMatrix";
import { Accordion } from "@/components/site/Accordion";
import { Carousel } from "@/components/site/Carousel";
import { PriceBlock } from "@/components/site/PriceBlock";
import { SectionTitle } from "@/components/site/SectionTitle";
import { Swatches } from "@/components/site/Swatches";
import { WishlistButton } from "@/components/site/WishlistButton";
import { Alert, SourceNote, Stars } from "@/components/ui";
import { quotaMap, stockView, tierView, viewer } from "@/components/b2b/b2b-view";
import { ConnectNote } from "@/components/b2b/ConnectState";
import { catalogQuery } from "@/lib/commerce";
import { getData } from "@/lib/data";
import { tierSavingsPct } from "@/lib/domain/pricing";
import { formatDate, formatUsd } from "@/lib/format";
import { str, type IdParams, type SearchParams } from "@/lib/params";

export default async function ProductPage({ params, searchParams }: { params: IdParams; searchParams: SearchParams }) {
  const v = await viewer();
  const s = v.session;
  const ctx = s?.context ?? null;
  const { id } = await params;
  const sp = await searchParams;
  const data = getData();
  const res = await data.getProduct(decodeURIComponent(id), catalogQuery(ctx));
  const p = res.product;
  if (!p) notFound();

  const pl = catalogQuery(ctx).priceListId;
  const color = p.colors.includes(str(sp.color)) ? str(sp.color) : (p.colors[0] ?? "");
  const colorSkus = p.skus.filter((k) => !color || k.color === color);
  const [bffTiers, stock, quotas, cart] = await Promise.all([
    tierView(v, colorSkus[0]?.id ?? ""),
    stockView(v, colorSkus.map((k) => k.id)),
    s && v.bff ? v.bff.listQuotas().catch(() => null) : Promise.resolve(null),
    s && v.bff ? v.bff.getCart().catch(() => null) : Promise.resolve(null),
  ]);
  // Signed in: the buyer's net and tiers from the BFF. Signed out: the store's list price only.
  const tiers = bffTiers ? bffTiers.map((t) => ({ minQuantity: t.minQuantity, unitPrice: t.unitPriceCents })) : tiersOf(p, pl).slice(0, 1);
  const quota = p.isNew ? (quotaMap(quotas)?.get(p.id) ?? null) : null;
  const inCart = cart ? cart.items.filter((l) => l.productId === p.id || p.skus.some((k) => k.id === l.skuId)).reduce((n, l) => n + l.quantity, 0) : 0;
  const images = galleryOf(p, color);
  const here = `/products/${encodeURIComponent(p.id)}`;
  const net = tiers[0]?.unitPrice ?? netOf(p, pl);
  const dcName = (wh: string) => stock?.dcs.find((d) => d.id === wh || wh.toLowerCase().includes(d.serves.toLowerCase()))?.name ?? wh;
  const warehouses = stock ? [...new Set(colorSkus.flatMap((k) => Object.keys(stock.bySku.get(k.id) ?? {})))] : [];

  const related = (await data.searchProducts(catalogQuery(ctx, { category: p.category })).catch(() => ({ products: [] as typeof p[] }))).products
    .filter((x) => x.id !== p.id)
    .slice(0, 10);

  const details = [
    ["Style", p.id],
    ["Department", p.department ?? "n/a"],
    ["Category", [p.category, p.subcategory].filter(Boolean).join(" / ")],
    ["Case pack", `${p.casePack} pairs of one size and color`],
    ["Colors", p.colors.join(", ")],
    ["Sizes", [...new Set(p.skus.map((k) => k.size))].join(" · ")],
    ["MSRP", p.msrp ? `${formatUsd(p.msrp)} per pair` : "n/a"],
    ["Margin at MSRP", p.msrp && net ? `${Math.round((1 - net / p.msrp) * 100)}%` : "n/a"],
  ];

  return (
    <div className="tw-container pb-10">
      <nav aria-label="Breadcrumb" className="py-4 text-[12px]" style={{ color: "var(--tw-muted)" }}>
        <ol className="flex flex-wrap gap-1">
          <li><Link href="/" className="hover:underline">Home</Link> /</li>
          {p.department ? <li><Link href={catalogHref({ dept: p.department })} className="hover:underline">{p.department}</Link> /</li> : null}
          <li><Link href={catalogHref({ dept: p.department, category: p.category })} className="hover:underline">{p.category}</Link> /</li>
          <li aria-current="page" className="text-[var(--tw-ink)]">{p.name}</li>
        </ol>
      </nav>

      {str(sp.added) ? <Alert tone="green">Added {str(sp.added)} pairs to the bag. <Link href="/cart" className="underline">Go to bag</Link></Alert> : null}
      {str(sp.listed) ? <Alert tone="green">Saved to the list &quot;{str(sp.listed)}&quot;. <Link href="/lists" className="underline">View lists</Link></Alert> : null}
      {str(sp.error) ? <Alert tone="red">{str(sp.error)}</Alert> : null}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:gap-12">
        <div className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <ProductGallery images={images} name={`${p.name}, ${color}`} tint={`${swatchOf(color)}33`} />
        </div>

        <div className="min-w-0 space-y-5" data-capability="02">
          <div className="flex items-start justify-between gap-3">
            <div>
              {p.isNew ? <p className="mb-1 text-[12px] font-bold uppercase" style={{ color: "var(--tw-success)" }}>New release</p> : null}
              <h1 className="text-[24px] font-bold leading-tight md:text-[28px]">{p.name}</h1>
              <div className="mt-1"><Stars rating={p.rating} count={p.reviewCount} /></div>
            </div>
            {s ? <WishlistButton action={toggleWishlist} productId={p.id} /> : null}
          </div>

          <div>
            {net ? (
              <PriceBlock net={net / 100} msrp={bffTiers && p.msrp ? p.msrp / 100 : undefined} unit="/ pair"
                label={bffTiers ? `Your ${ctx?.priceList.name || "contract"} price` : "List price"} showSavings={Boolean(bffTiers)} size="lg" />
            ) : null}
            <p className="mt-1 text-[12px]" style={{ color: "var(--tw-muted)" }}>
              {bffTiers ? `Net price before volume tiers. Case of ${p.casePack}.` : `Sign in for your contract price and volume tiers. Case of ${p.casePack}.`}
            </p>
          </div>

          {!bffTiers ? <div data-capability="03"><ConnectNote state={v.state} what="your volume pricing" /></div> : tiers.length > 1 ? (
            <table className="w-full border-collapse text-[13px]" data-capability="03">
              <caption className="mb-1 text-left text-[13px] font-bold">Volume pricing (all colors and sizes of this style count)</caption>
              <thead>
                <tr className="border-b border-[var(--tw-gray-300)] text-left" style={{ color: "var(--tw-muted)" }}>
                  <th className="py-1 font-normal">Pairs</th><th className="py-1 text-right font-normal">Per pair</th><th className="py-1 text-right font-normal">You save</th>
                </tr>
              </thead>
              <tbody>
                {tiers.map((t, i) => (
                  <tr key={t.minQuantity} className="border-b border-[var(--tw-gray-100)]">
                    <td className="py-1">{t.minQuantity}{tiers[i + 1] ? `–${tiers[i + 1].minQuantity - 1}` : "+"}</td>
                    <td className="py-1 text-right font-bold tabular-nums">{formatUsd(t.unitPrice)}</td>
                    <td className="py-1 text-right" style={{ color: "var(--tw-success)" }}>{i === 0 ? "" : `${tierSavingsPct(tiers, t)}%`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}

          <div>
            <p className="mb-2 text-[14px]"><span className="font-bold">Color:</span> {color}</p>
            <Swatches
              size="lg"
              label="Colors"
              swatches={p.colors.map((c) => ({
                name: c,
                hex: swatchOf(c).startsWith("#") ? swatchOf(c) : undefined,
                image: galleryOf(p, c)[0],
                href: `${here}?color=${encodeURIComponent(c)}`,
                selected: c === color,
              }))}
            />
          </div>

          <PdpBuyBox
            key={color}
            productId={p.id}
            casePack={p.casePack}
            canBuy={Boolean(s?.can.buy)}
            blockedLabel={s ? "Your role can't order" : "Sign in to order"}
            quotaRemaining={quota ? quota.remaining : null}
            sizeChartHref="#size-guide"
            sizes={colorSkus.map((k) => ({ value: k.id, label: k.size.replace(/^US /, ""), available: k.stock.east + k.stock.west > 0 }))}
            actions={{ cart: addSizeRun, quote: addSizeRunToQuote, list: addSizeRunToList }}
          />

          <section aria-labelledby="stock-title" data-capability="10" className="border-t border-[var(--tw-gray-300)] pt-4">
            <h2 id="stock-title" className="mb-2 text-[14px] font-bold">Availability ({color})</h2>
            {stock && warehouses.length ? (
              <ul className="space-y-1.5 text-[13px]">
                {warehouses.map((wh) => {
                  const units = colorSkus.reduce((n, k) => n + (stock.bySku.get(k.id)?.[wh] ?? 0), 0);
                  return (
                    <li key={wh} className="flex flex-wrap items-baseline justify-between gap-2">
                      <span>
                        <span aria-hidden="true" className={`mr-1.5 inline-block h-2 w-2 rounded-full ${units > 0 ? "bg-[var(--tw-success)]" : "bg-[var(--tw-red)]"}`} />
                        {dcName(wh)}
                      </span>
                      <span className="tabular-nums">{units.toLocaleString("en-US")} pairs</span>
                    </li>
                  );
                })}
              </ul>
            ) : <ConnectNote state={v.state} what="stock per distribution center" />}
          </section>

          {quota ? (
            <section data-capability="08" className="rounded-[4px] bg-[var(--tw-gray-100)] p-4 text-[13px]">
              <p className="font-bold">New-product allocation</p>
              <p className="mt-1">
                Your sales rep has <strong>{quota.remaining}</strong> of {quota.allocated} pairs left for their accounts this season ({quota.used} used). Orders above the remainder are blocked.
              </p>
              <div className="mt-2 h-1.5 bg-white" role="progressbar" aria-label="Allocation used" aria-valuemin={0} aria-valuemax={quota.allocated} aria-valuenow={quota.used}>
                <div className={`h-1.5 ${quota.remaining === 0 ? "bg-[var(--tw-red)]" : "bg-[var(--tw-ink)]"}`} style={{ width: `${quota.allocated ? Math.min(100, (quota.used / quota.allocated) * 100) : 100}%` }} />
              </div>
            </section>
          ) : p.isNew && !s ? <div data-capability="08"><ConnectNote state={v.state} what="the new-product allocation left" /></div> : null}

          <Accordion
            items={[
              { id: "description", title: "Description", defaultOpen: true, content: <p className="whitespace-pre-line text-[14px] leading-relaxed">{p.description}</p> },
              {
                id: "details",
                title: "Details and case pack",
                content: (
                  <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[13px]">
                    {details.map(([k, v]) => <div key={k} className="contents"><dt style={{ color: "var(--tw-muted)" }}>{k}</dt><dd>{v}</dd></div>)}
                  </dl>
                ),
              },
              { id: "size-guide", title: "Size guide (US)", content: <SizeGuide /> },
              {
                id: "shipping",
                title: "Shipping from your DC",
                content: (
                  <div className="space-y-2 text-[13px]">
                    <p>Orders ship from the distribution center that serves your unit&apos;s ZIP code (East or West). Sizes out of stock there ship from the other DC, with a longer lead time.</p>
                    <p>Orders over your unit&apos;s approval limit wait for your approver before they ship. <Link href="/distribution" className="underline">Coverage map</Link></p>
                  </div>
                ),
              },
              {
                id: "reviews",
                title: `Retailer reviews (${p.reviewCount})`,
                content: p.reviews?.length ? (
                  <ul className="divide-y divide-[var(--tw-gray-100)]">
                    {p.reviews.map((r, i) => (
                      <li key={i} className="py-2 text-[13px]">
                        <div className="flex flex-wrap items-center gap-2"><Stars rating={r.rating} count={1} /><strong>{r.title}</strong></div>
                        <p className="mt-1">{r.text}</p>
                        <p className="mt-1 text-[12px]" style={{ color: "var(--tw-muted)" }}>{r.author}, {r.location} · {formatDate(r.date)}</p>
                      </li>
                    ))}
                  </ul>
                ) : <p className="text-[13px]">No reviews yet.</p>,
              },
            ]}
          />
        </div>
      </div>

      <section id="size-run" aria-labelledby="size-run-title" data-capability="04" className="relative mt-12 overflow-x-clip border-t border-[var(--tw-gray-300)] pt-8">
        <SectionTitle title="Order the full size run" sub={`Every color × US size in one go. Quantities in pairs, multiples of ${p.casePack}; the tier price updates as you type.`} />
        <h2 id="size-run-title" className="tw-sr-only">Order the full size run</h2>
        {s ? (
          <SizeMatrix
            productId={p.id}
            skus={p.skus}
            tiers={tiers}
            casePack={p.casePack}
            inCart={inCart}
            homeDc="east"
            quotaRemaining={quota ? quota.remaining : null}
            actions={{ cart: addSizeRun, quote: addSizeRunToQuote, list: addSizeRunToList }}
            canBuy={Boolean(s?.can.buy)}
          />
        ) : <ConnectNote state={v.state} what="size-run ordering" />}
      </section>

      {related.length ? (
        <section className="mt-12" data-capability="02">
          <SectionTitle title="You may also like" action={{ label: "See all", href: catalogHref({ dept: p.department, category: p.category }) }} />
          <Carousel label="You may also like" perView={{ md: 3, lg: 5 }} peek>
            {related.map((r) => (
              <B2bProductTile
                key={r.id}
                p={r}
                priceListId={pl}
                quota={quotaMap(quotas)?.get(r.id) ?? null}
                back={here}
                compact
              />
            ))}
          </Carousel>
        </section>
      ) : null}
      <SourceNote source={res.source} error={res.error} />
    </div>
  );
}

function SizeGuide() {
  const rows = [
    ["W 5.5-6 / M 4.5-5", "8.9 in"], ["W 6.5-7 / M 5.5-6", "9.3 in"], ["W 7.5-8 / M 6.5-7", "9.6 in"],
    ["W 8.5-9.5 / M 7.5-8.5", "10.0 in"], ["W 10.5-11 / M 9.5-10", "10.4 in"], ["W 12-13 / M 11-12", "11.0 in"],
  ];
  return (
    <div className="text-[13px]">
      <p className="mb-2">Adult flip flops come in paired US sizes. Measure the foot from heel to longest toe.</p>
      <table className="w-full border-collapse">
        <thead><tr className="border-b border-[var(--tw-gray-300)] text-left" style={{ color: "var(--tw-muted)" }}><th className="py-1 font-normal">US size</th><th className="py-1 font-normal">Foot length</th></tr></thead>
        <tbody>{rows.map(([a, b]) => <tr key={a} className="border-b border-[var(--tw-gray-100)]"><td className="py-1">{a}</td><td className="py-1">{b}</td></tr>)}</tbody>
      </table>
      <p className="mt-2" style={{ color: "var(--tw-muted)" }}>Kids sizes run 4C to 5Y. Runs true to size; between sizes, order the larger.</p>
    </div>
  );
}
