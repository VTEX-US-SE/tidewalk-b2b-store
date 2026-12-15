import { AccountDashboard } from "@/components/b2b/AccountDashboard";
import { B2bAccountBar, accountLinks } from "@/components/b2b/B2bAccountBar";
import { B2bProductTile } from "@/components/b2b/B2bProductTile";
import { dashboardView, quotaMap, viewer } from "@/components/b2b/b2b-view";
import { localBanners, pickBanner } from "@/components/b2b/banners";
import { DepartmentTiles, PreSeasonHero, VolumePromo, daysUntil, preseasonDeadline, type DepartmentTile } from "@/components/b2b/HomeBlocks";
import { imageOf, tiersOf } from "@/components/b2b/product-view";
import { DEPARTMENTS } from "@/components/b2b/site-nav";
import { pendingApprovals } from "@/components/Header";
import { Carousel } from "@/components/site/Carousel";
import { SectionTitle } from "@/components/site/SectionTitle";
import Link from "next/link";
import { catalogQuery } from "@/lib/commerce";
import { getData } from "@/lib/data";
import type { Product } from "@/lib/domain/types";

/**
 * B2B home in the source store's layout: full-bleed pre-season hero under
 * the overlay header, account bar, account dashboard (BFF data, empty states
 * when not connected), department tiles, new releases with allocation left,
 * volume-pricing block, best sellers, wholesale services strip.
 */
export default async function Home() {
  const v = await viewer();
  const s = v.session;
  const ctx = s?.context ?? null;
  const [catalog, dash, approvals] = await Promise.all([
    getData().searchProducts(catalogQuery(ctx)).catch(() => ({ products: [] as Product[] })),
    dashboardView(v),
    pendingApprovals(v),
  ]);
  const products = catalog.products;
  const fresh = products.filter((p) => p.isNew);
  const bestSellers = products.filter((p) => !p.isNew).slice(0, 10);
  const quotas = quotaMap(dash.quotas);
  const pl = catalogQuery(ctx).priceListId;

  const deadline = preseasonDeadline();
  const banners = localBanners();
  const hero = pickBanner(banners, [/glitter_d|hero.*(desk|_d)|video-hero/i]);
  const heroMobile = pickBanner(banners, [/glitter_m|hero.*(mob|_m)/i]);
  const bannerFor = (re: RegExp) => banners.find((b) => re.test(b.src))?.src;
  const anchor = bestSellers.find((p) => tiersOf(p, pl).length) ?? bestSellers[0] ?? products[0];
  const allocated = dash.quotas?.reduce((n, q) => n + q.remaining, 0);

  const tiles: DepartmentTile[] = [
    ...DEPARTMENTS.map((d) => {
      const inDept = products.filter((p) => p.department === d);
      const local = d === "Women" ? bannerFor(/women/i) : d === "Men" ? bannerFor(/(^|[^o])men/i) : undefined;
      return { label: d, href: `/catalog?dept=${d}`, image: local ?? (inDept[0] ? imageOf(inDept[0]) : undefined), count: inDept.length || (local ? 1 : 0) };
    }),
    { label: "New releases", href: "/catalog?new=1", image: bannerFor(/custo/i) ?? (fresh[0] ? imageOf(fresh[0]) : undefined), count: 1 },
  ].filter((t) => t.count > 0).slice(0, 4);

  const tileFor = (p: Product) => (
    <B2bProductTile
      p={p}
      priceListId={pl}
      quota={quotas?.get(p.id) ?? null}
      back="/catalog"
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
        quotaNote={allocated !== undefined && dash.quotas?.length ? `${allocated.toLocaleString("en-US")} pairs of new-style allocation left for your territory.` : undefined}
      />

      {s ? <B2bAccountBar s={s} links={accountLinks(s, approvals)} /> : null}

      <AccountDashboard v={v} d={dash} />

      <DepartmentTiles tiles={tiles} />

      {fresh.length ? (
        <section data-capability="08" className="tw-container" style={{ paddingBlock: 24 }}>
          <SectionTitle
            title="New releases"
            sub={quotas ? "Allocated per sales rep: each style shows the pairs left in your rep's allocation." : "New styles. Allocation per sales rep shows once you sign in."}
            action={{ label: "See all", href: "/catalog?new=1" }}
          />
          <Carousel label="New releases" perView={{ md: 3, lg: 5 }} peek>
            {fresh.slice(0, 12).map((p) => <div key={p.id}>{tileFor(p)}</div>)}
          </Carousel>
        </section>
      ) : null}

      {anchor ? (
        <VolumePromo
          tiers={s ? tiersOf(anchor, pl) : []}
          casePack={anchor.casePack}
          image={bannerFor(/under50|gift|summer|editorial/i) ?? imageOf(anchor)}
          priceListName={ctx?.priceList.name || "contract"}
        />
      ) : null}

      {bestSellers.length ? (
        <section data-capability="02" className="tw-container" style={{ paddingBlock: 24 }}>
          <SectionTitle
            title={ctx?.organization.profile ? "Best sellers for your profile" : "Best sellers"}
            sub={ctx ? `In your catalog${ctx.priceList.name ? `, at your ${ctx.priceList.name} prices` : ""}.` : "Sign in to see your contract prices."}
            action={{ label: "See all", href: "/catalog?sort=best" }}
          />
          <Carousel label="Best sellers" perView={{ md: 3, lg: 5 }} peek>
            {bestSellers.map((p) => <div key={p.id}>{tileFor(p)}</div>)}
          </Carousel>
        </section>
      ) : null}

      <CasePackStrip />
    </div>
  );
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
