import Link from "next/link";
import { redirect } from "next/navigation";
import { AccountDashboard } from "@/components/b2b/AccountDashboard";
import { B2bAccountBar, accountLinks } from "@/components/b2b/B2bAccountBar";
import { pendingApprovalsFor } from "@/components/Header";
import { B2bProductTile } from "@/components/b2b/B2bProductTile";
import { localBanners, pickBanner } from "@/components/b2b/banners";
import { DepartmentTiles, PreSeasonHero, VolumePromo, daysUntil, preseasonDeadline, type DepartmentTile } from "@/components/b2b/HomeBlocks";
import { imageOf, stockAt, tiersOf } from "@/components/b2b/product-view";
import { Carousel } from "@/components/site/Carousel";
import { SectionTitle } from "@/components/site/SectionTitle";
import { OrderStatusBadge } from "@/components/ui";
import { catalogQuery, deliveryView, openBalance, quotaFor, repForOrganization, visibleOrders } from "@/lib/commerce";
import { getData } from "@/lib/data";
import { demo } from "@/lib/data/demo-store";
import type { Product } from "@/lib/domain/types";
import { formatUsd } from "@/lib/format";
import { world } from "@/lib/mock/world";
import { visibleQuotes } from "@/lib/quotes";
import { getSession } from "@/lib/session";

const capabilities = [
  { n: "01", title: "Onboard the organization", href: "/organization" },
  { n: "02", title: "Catalog and prices by customer", href: "/catalog" },
  { n: "03", title: "Find and buy", href: "/catalog" },
  { n: "04", title: "Bulk and repeat orders", href: "/quick-order" },
  { n: "05", title: "Quotes", href: "/quotes" },
  { n: "06", title: "Assisted selling", href: "/assisted" },
  { n: "07", title: "Approval workflow", href: "/approvals" },
  { n: "08", title: "Quotas for new products", href: "/quotas" },
  { n: "09", title: "Order tracking", href: "/orders" },
  { n: "10", title: "Two distribution centers", href: "/distribution" },
];

const DEPARTMENTS = ["Women", "Men", "Kids"];

export default async function Home() {
  const s = await getSession();
  if (!s) redirect("/login");

  const quotes = visibleQuotes(s);
  const orders = visibleOrders(s);
  const ctx = s.context;

  if (!ctx) {
    return (
      <>
        <B2bAccountBar s={s} links={accountLinks(s, pendingApprovalsFor(s))} />
        <InternalHome name={s.user.name} title={s.user.title} canSell={s.can.sell} quotes={quotes} orders={orders} />
      </>
    );
  }

  const rep = repForOrganization(ctx.organization.id);
  const delivery = deliveryView(ctx.unit);
  const owner = s.buyer?.id ?? s.user.id;
  const favorites = demo().wishlists.get(owner) ?? new Set<string>();
  const catalog = await getData().searchProducts(catalogQuery(ctx));
  const products = catalog.products;
  const fresh = products.filter((p) => p.isNew);
  const bestSellers = rankForProfile(products, ctx.organization.profile).slice(0, 10);
  const dcLabel = `${delivery.homeDc.city}, ${delivery.homeDc.state}`;

  const deadline = preseasonDeadline();
  const banners = localBanners();
  const hero = pickBanner(banners, [/glitter_d|hero.*(desk|_d)|video-hero/i]);
  const heroMobile = pickBanner(banners, [/glitter_m|hero.*(mob|_m)/i]);
  const bannerFor = (re: RegExp) => banners.find((b) => re.test(b.src))?.src;
  const anchor = bestSellers[0] ?? products[0];
  const quotaTotals = rep
    ? fresh.map((p) => quotaFor(rep.id, p.id)).filter((q): q is NonNullable<typeof q> => Boolean(q))
    : [];
  const quotaNote = rep && quotaTotals.length
    ? `${rep.name.split(" ")[0]} has ${quotaTotals.reduce((n, q) => n + q.remaining, 0).toLocaleString("en-US")} pairs of new-style allocation left for your territory.`
    : undefined;

  const tiles: DepartmentTile[] = [
    ...DEPARTMENTS.map((d) => {
      const inDept = products.filter((p) => p.department === d);
      const local = d === "Women" ? bannerFor(/women/i) : d === "Men" ? bannerFor(/(^|[^o])men/i) : undefined;
      return { label: d, href: `/catalog?dept=${d}`, image: local ?? imageOf(inDept[0] ?? anchor), count: inDept.length };
    }),
    (() => {
      const acc = products.filter((p) => p.category === "Accessories" || p.category === "Swimwear");
      return { label: "Swim & accessories", href: "/catalog?category=Accessories", image: imageOf(acc[0] ?? anchor), count: acc.length };
    })(),
    { label: "New releases", href: "/catalog?new=1", image: bannerFor(/custo/i) ?? imageOf(fresh[0] ?? anchor), count: fresh.length },
  ].filter((t) => t.count > 0).slice(0, 4);

  const tileFor = (p: Product) => (
    <B2bProductTile
      p={p}
      priceListId={ctx.priceList.id}
      favorite={favorites.has(p.id)}
      quota={p.isNew && rep ? quotaFor(rep.id, p.id) : null}
      homeStock={stockAt(p, delivery.home)}
      dcLabel={delivery.homeDc.city}
      back="/"
      compact
    />
  );

  return (
    <div>
      <PreSeasonHero
        image={hero?.src}
        mobileImage={heroMobile?.src}
        deadline={deadline}
        days={daysUntil(deadline)}
        newCount={fresh.length}
        quotaNote={quotaNote}
      />

      <B2bAccountBar s={s} links={accountLinks(s, pendingApprovalsFor(s))} />

      <AccountDashboard
        orgName={ctx.organization.name}
        profile={ctx.organization.profile}
        unitName={ctx.unit.name}
        priceListName={ctx.priceList.name}
        isImpersonating={s.isImpersonating}
        actingAsName={s.buyer?.name}
        canBuy={s.can.buy}
        quickOrderExamples={products.filter((p) => !p.isNew).flatMap((p) => p.skus.slice(0, 1).map((k) => k.id)).slice(0, 3)}
        recentOrders={orders.filter((o) => o.organizationId === ctx.organization.id)}
        quotes={quotes.filter((q) => q.organizationId === ctx.organization.id && ["draft", "countered"].includes(q.status))}
        approvals={s.can.approve ? demo().orders.filter((o) => o.organizationId === ctx.organization.id && o.status === "pending-approval") : []}
        savedCarts={demo().savedCarts.filter((c) => c.ownerId === owner)}
        credit={{ limit: ctx.contract.creditLimit, open: openBalance(ctx.organization.id) }}
        paymentTerms={ctx.contract.paymentTerms}
        dc={delivery.homeDc}
        dcEta={delivery.eta(delivery.home)}
        rep={rep}
      />

      <DepartmentTiles tiles={tiles} />

      {fresh.length ? (
        <section data-capability="08" className="tw-container" style={{ paddingBlock: 24 }}>
          <SectionTitle
            title="New releases"
            sub={rep ? `Allocated per sales rep: each style shows the pairs left in ${rep.name}'s allocation.` : "New styles in your catalog."}
            action={{ label: "See all", href: "/catalog?new=1" }}
          />
          <Carousel label="New releases" perView={{ md: 3, lg: 5 }} peek>
            {fresh.slice(0, 12).map((p) => <div key={p.id}>{tileFor(p)}</div>)}
          </Carousel>
        </section>
      ) : null}

      {anchor ? (
        <VolumePromo
          tiers={tiersOf(anchor, ctx.priceList.id)}
          casePack={anchor.casePack}
          image={bannerFor(/under50|gift|summer|editorial/i) ?? imageOf(anchor)}
          priceListName={ctx.priceList.name}
        />
      ) : null}

      {bestSellers.length ? (
        <section data-capability="02" className="tw-container" style={{ paddingBlock: 24 }}>
          <SectionTitle
            title="Best sellers for your profile"
            sub={`Most ordered by ${ctx.organization.profile} accounts, at your ${ctx.priceList.name} prices. Stock at ${dcLabel}.`}
            action={{ label: "See all", href: "/catalog?sort=best" }}
          />
          <Carousel label="Best sellers for your profile" perView={{ md: 3, lg: 5 }} peek>
            {bestSellers.map((p) => <div key={p.id}>{tileFor(p)}</div>)}
          </Carousel>
        </section>
      ) : null}

      <CasePackStrip />
    </div>
  );
}

/** Products ranked by pairs ordered by organizations of the same profile, then by reviews. */
function rankForProfile(products: Product[], profile: string): Product[] {
  const orgs = new Set(world().organizations.filter((o) => o.profile === profile).map((o) => o.id));
  const pairs = new Map<string, number>();
  for (const o of demo().orders) {
    if (!orgs.has(o.organizationId)) continue;
    for (const l of o.lines) pairs.set(l.productId, (pairs.get(l.productId) ?? 0) + l.quantity);
  }
  return [...products]
    .filter((p) => !p.isNew)
    .sort((a, b) => (pairs.get(b.id) ?? 0) - (pairs.get(a.id) ?? 0) || b.reviewCount * b.rating - a.reviewCount * a.rating);
}

/** Service strip that replaces the source's consumer newsletter and student-discount blocks. */
function CasePackStrip() {
  const items = [
    { cap: "04", title: "Quick order and CSV", text: "Paste SKUs or upload your order guide.", href: "/quick-order" },
    { cap: "05", title: "Quotes", text: "Ask your rep for a better price on volume.", href: "/quotes" },
    { cap: "07", title: "Buying policies", text: "Orders over your limit go to your approver.", href: "/approvals" },
    { cap: "09", title: "Track orders and invoices", text: "Status, tracking and invoices in one place.", href: "/orders" },
  ];
  return (
    <section aria-label="Wholesale services" className="border-t border-black/10 bg-[#f7f5f2]">
      <ul className="mx-auto grid max-w-[1440px] grid-cols-2 gap-px md:grid-cols-4">
        {items.map((i) => (
          <li key={i.title} data-capability={i.cap}>
            <Link href={i.href} className="block h-full px-5 py-6 hover:bg-white">
              <p className="text-[13px] font-semibold uppercase tracking-wide">{i.title}</p>
              <p className="mt-1 text-[13px] text-black/70">{i.text}</p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function InternalHome({ name, title, canSell, quotes, orders }: {
  name: string;
  title: string;
  canSell: boolean;
  quotes: ReturnType<typeof visibleQuotes>;
  orders: ReturnType<typeof visibleOrders>;
}) {
  const waiting = quotes.filter((q) => q.status === "submitted");
  const pending = orders.filter((o) => o.status === "pending-approval");
  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-6 text-black md:px-3">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[12px] uppercase tracking-[0.12em] text-black/60">{title}</p>
          <h1 className="text-[28px] font-medium uppercase tracking-tight">Good day, {name.split(" ")[0]}</h1>
        </div>
        <Link href={canSell ? "/assisted" : "/orders"} className="bg-black px-4 py-2.5 text-[13px] font-semibold uppercase tracking-wide text-white hover:bg-black/80">
          {canSell ? "Shop for a customer" : "All orders"}
        </Link>
      </div>
      <div className="grid gap-3 lg:grid-cols-3">
        <section data-capability="05" className="border border-black/10 p-4">
          <h2 className="mb-2 text-[12px] font-semibold uppercase tracking-[0.08em]">Quotes waiting for you ({waiting.length})</h2>
          {waiting.length ? (
            <ul className="text-[13px]">{waiting.map((q) => <li key={q.id} className="py-1"><Link href={`/quotes/${q.id}`} className="hover:underline">{q.id} {q.name}</Link></li>)}</ul>
          ) : <p className="text-[13px] text-black/60">None.</p>}
        </section>
        <section data-capability="07" className="border border-black/10 p-4">
          <h2 className="mb-2 text-[12px] font-semibold uppercase tracking-[0.08em]">Customer orders on hold ({pending.length})</h2>
          {pending.length ? (
            <ul className="text-[13px]">{pending.map((o) => <li key={o.id} className="flex justify-between py-1"><Link href={`/orders/${o.id}`} className="hover:underline">{o.id}</Link><span>{formatUsd(o.total)}</span></li>)}</ul>
          ) : <p className="text-[13px] text-black/60">None.</p>}
        </section>
        <section data-capability="09" className="border border-black/10 p-4">
          <h2 className="mb-2 text-[12px] font-semibold uppercase tracking-[0.08em]">Latest orders</h2>
          <ul className="text-[13px]">{orders.slice(0, 5).map((o) => <li key={o.id} className="flex items-center justify-between gap-2 py-1"><Link href={`/orders/${o.id}`} className="hover:underline">{o.id}</Link><OrderStatusBadge status={o.status} /></li>)}</ul>
        </section>
      </div>
      <section className="mt-6">
        <h2 className="mb-2 text-[12px] font-semibold uppercase tracking-[0.08em] text-black/60">POC capabilities</h2>
        <ol className="flex flex-wrap gap-2 text-[13px]">
          {capabilities.map((c) => (
            <li key={c.n}><Link href={c.href} data-capability={c.n} className="inline-block border border-black/20 px-3 py-1 hover:border-black">{c.n}. {c.title}</Link></li>
          ))}
        </ol>
      </section>
    </div>
  );
}
