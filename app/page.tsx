import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";

import { HeroCarousel, type HeroSlide } from "@/components/store/home/HeroCarousel";
import { ProductShowcase } from "@/components/store/home/ProductShowcase";
import { BoltIcon, BuildingIcon, CheckCircleIcon, ListIcon, QuoteIcon, TruckIcon, WalletIcon } from "@/components/store/icons";
import { ProductTile } from "@/components/store/ProductCard";
import { btn, Skeleton } from "@/components/store/ui";
import { searchProducts } from "@/lib/store/catalog";
import { formatCents } from "@/lib/store/product";
import { getCategories, type CategoryNode } from "@/lib/store/public";
import { getViewer, gqlOrNull, isApprover, type Viewer } from "@/lib/store/server";

const HERO_COPY: Record<string, { title: string; body: string }> = {
  women: { title: "Ready for summer shelves", body: "Swimwear, dresses and flip flops in mixed-size case packs, priced by your contract." },
  men: { title: "Stocked for every season", body: "Board shorts, tees and best-selling flip flops that keep your aisles full." },
  kids: { title: "Small sizes, big sell-through", body: "Kids footwear in ready-to-merchandise assortments for every store format." },
};

export default function Home() {
  return (
    <>
      <Suspense fallback={<div className="h-[440px] bg-brand-deep" />}>
        <TopSection />
      </Suspense>
      <Suspense fallback={<TilesSkeleton />}>
        <CategoryTiles />
      </Suspense>
      <QuickOrderBanner />
      <Suspense fallback={<div className="container-store py-14"><Skeleton className="h-80" /></div>}>
        <Showcase />
      </Suspense>
      <Suspense fallback={null}>
        <BecomeBuyerBand />
      </Suspense>
    </>
  );
}

async function TopSection() {
  const viewer = await getViewer();
  if (viewer) return <MemberHome viewer={viewer} />;
  const departments = await getCategories();
  const slides: HeroSlide[] = await Promise.all(
    departments.slice(0, 3).map(async (d) => {
      const key = d.slug.replace(/^\//, "");
      const { products } = await searchProducts({ categoryPath: [key], first: 30, sort: "orders_desc" });
      const copy = HERO_COPY[key] ?? { title: `Shop ${d.name}`, body: "Wholesale assortments with contract pricing." };
      return {
        eyebrow: `${d.name} · Wholesale`,
        title: copy.title,
        body: copy.body,
        href: d.slug,
        cta: "See more",
        images: products.map((p) => p.image).filter((x): x is string => Boolean(x)).slice(0, 3),
      };
    }),
  );
  return <HeroCarousel slides={slides} />;
}

async function MemberHome({ viewer }: { viewer: Viewer }) {
  const data = await gqlOrNull<{
    b2bOrderStats: { open: number; pendingApproval: number };
    b2bBudgets: { amountCents: number; remainingCents: number }[];
  }>(`query { b2bOrderStats { open pendingApproval } b2bBudgets { amountCents remainingCents } }`).catch(() => null);
  const budgets = data?.b2bBudgets ?? [];
  const total = budgets.reduce((s, b) => s + b.amountCents, 0);
  const left = budgets.reduce((s, b) => s + b.remainingCents, 0);
  const stats = [
    { label: "Open orders", value: data ? String(data.b2bOrderStats.open) : "—", href: "/orders" },
    { label: "Waiting approval", value: data ? String(data.b2bOrderStats.pendingApproval) : "—", href: "/approvals" },
    { label: "Budget left", value: total > 0 ? `${Math.round((left / total) * 100)}%` : "—", hint: total > 0 ? `${formatCents(left)} of ${formatCents(total)}` : "No budget set", href: "/organization#budgets" },
  ];
  const actions = [
    { label: "Quick order", body: "Paste SKUs or upload a CSV", href: "/quick-order", Icon: BoltIcon },
    { label: "Saved carts", body: "Reorder your store templates", href: "/lists", Icon: ListIcon },
    { label: "Track orders", body: "Status and delivery", href: "/orders", Icon: TruckIcon },
    ...(isApprover(viewer) ? [{ label: "Approvals", body: "Orders waiting for you", href: "/approvals", Icon: CheckCircleIcon }] : []),
    { label: "Request a quote", body: "Volume and seasonal deals", href: "/quotes", Icon: QuoteIcon },
    { label: "Budgets", body: "Spend by organization unit", href: "/organization#budgets", Icon: WalletIcon },
    { label: "My organization", body: "Users, addresses, policies", href: "/organization", Icon: BuildingIcon },
  ];
  return (
    <section className="bg-[#f6f2ea]">
      <div className="container-store py-10">
        <div className="relative overflow-hidden rounded-[14px] bg-gradient-to-r from-brand-deep via-brand to-brand-hover px-8 py-10 text-white">
          <p className="eyebrow text-[#f1e6d0]">Member account</p>
          <h1 className="mt-3 font-display text-4xl font-medium">
            Welcome back, <em className="not-italic text-amber">{viewer.firstName}</em>
          </h1>
          <p className="mt-2 text-brand-pale">
            {viewer.contract?.name ?? viewer.contract?.corporateName ?? "Your organization"}
            {viewer.orgUnit ? ` · ${viewer.orgUnit.name}` : ""}
          </p>
        </div>
        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {stats.map((s) => (
            <Link key={s.label} href={s.href} className="rounded-[12px] border border-[#e0d9ca] bg-white p-5 hover:border-brand">
              <p className="eyebrow text-[11px] text-[#5d6f68]">{s.label}</p>
              <p className="mt-2 font-display text-3xl text-ink">{s.value}</p>
              {s.hint && <p className="mt-1 text-xs text-[#7b8a84]">{s.hint}</p>}
            </Link>
          ))}
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-7">
          {actions.map(({ label, body, href, Icon }) => (
            <Link key={label} href={href} className="group rounded-[12px] border border-[#e0d9ca] bg-white p-4 hover:border-brand hover:bg-brand-tint">
              <Icon size={22} className="text-brand" />
              <p className="mt-3 text-sm font-semibold text-ink">{label}</p>
              <p className="mt-0.5 text-xs text-[#6b7a74]">{body}</p>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

function leafCategories(tree: CategoryNode[]) {
  const out: { name: string; slug: string; parent: string }[] = [];
  for (const d of tree) for (const c of d.children) for (const g of c.children) out.push({ name: g.name, slug: g.slug, parent: `${d.name} ${c.name}` });
  return out;
}

async function CategoryTiles() {
  const leaves = leafCategories(await getCategories()).slice(0, 8);
  const tiles = await Promise.all(
    leaves.map(async (l) => {
      const { products, total } = await searchProducts({ categoryPath: l.slug.split("/").filter(Boolean), first: 4, sort: "orders_desc" });
      return { ...l, image: products[0]?.image ?? null, total };
    }),
  );
  return (
    <section className="container-store py-14">
      <h2 className="eyebrow mb-8 text-center text-sm text-ink">Shop by category</h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {tiles
          .filter((t) => t.total > 0)
          .map((t, i) => (
            <Link
              key={t.slug}
              href={t.slug}
              className="group relative aspect-[4/5] overflow-hidden"
              style={{ background: ["#2f5a4d", "#7a5f3a", "#4a7d6c", "#5b4a3f", "#5b7b8c", "#3f5e54"][i % 6] }}
            >
              {t.image && (
                <Image src={t.image} alt="" fill sizes="(min-width:768px) 25vw, 50vw" className="object-contain p-8 transition-transform duration-500 group-hover:scale-105" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/5 to-transparent" />
              <div className="absolute inset-x-0 bottom-6 text-center text-white">
                <p className="eyebrow text-[10px] opacity-80">{t.parent}</p>
                <p className="eyebrow mt-1 text-sm font-semibold">{t.name}</p>
              </div>
            </Link>
          ))}
      </div>
    </section>
  );
}

function TilesSkeleton() {
  return (
    <div className="container-store grid grid-cols-2 gap-3 py-14 md:grid-cols-4">
      {Array.from({ length: 8 }, (_, i) => (
        <Skeleton key={i} className="aspect-[4/5]" />
      ))}
    </div>
  );
}

async function Showcase() {
  const [viewer, departments] = await Promise.all([getViewer(), getCategories()]);
  const tabs = [
    { label: "Best sellers", query: { sort: "orders_desc" as const } },
    { label: "New arrivals", query: { sort: "release_desc" as const } },
    ...departments.map((d) => ({ label: d.name, query: { categoryPath: [d.slug.replace(/^\//, "")], sort: "orders_desc" as const } })),
  ];
  const results = await Promise.all(tabs.map((t) => searchProducts({ ...t.query, first: 40 })));
  return (
    <ProductShowcase
      title={viewer ? "Recommended for your stores" : "Popular right now"}
      tabs={tabs.map((t, i) => ({
        label: t.label,
        content: (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {results[i].products.slice(0, 8).map((p) => (
              <ProductTile key={p.productId} p={p} loggedIn={Boolean(viewer)} />
            ))}
          </div>
        ),
      }))}
    />
  );
}

function QuickOrderBanner() {
  return (
    <section className="container-store">
      <div className="relative overflow-hidden rounded-2xl bg-brand px-8 py-10 text-white md:px-12">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{ backgroundImage: "radial-gradient(#fff 1px, transparent 1px)", backgroundSize: "18px 18px" }}
        />
        <div className="relative max-w-xl">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/30 px-3 py-1 text-xs">
            <BoltIcon size={14} /> Quick order
          </span>
          <h2 className="mt-4 font-display text-4xl font-medium leading-tight">
            Know your SKUs? <span className="rounded-md bg-amber px-2 text-brand-deep">Skip</span> the browsing.
          </h2>
          <p className="mt-3 text-brand-pale">Paste a list, upload a CSV or reorder a saved cart. Case packs and contract prices are applied as you go.</p>
          <div className="mt-5 flex flex-wrap gap-2 text-xs">
            {["Paste SKUs", "Upload CSV", "Reorder a saved cart", "Request a quote"].map((c) => (
              <span key={c} className="rounded-full border border-white/30 px-3 py-1">
                {c}
              </span>
            ))}
          </div>
          <Link href="/quick-order" className={`${btn.amber} mt-7`}>
            Open quick order
          </Link>
        </div>
      </div>
    </section>
  );
}

async function BecomeBuyerBand() {
  if (await getViewer()) return null;
  return (
    <section className="container-store pb-4">
      <div className="flex flex-col items-start justify-between gap-6 rounded-2xl border border-line bg-white p-8 md:flex-row md:items-center">
        <div>
          <p className="eyebrow text-brand-hover">Not a buyer yet?</p>
          <h2 className="mt-2 font-display text-2xl text-ink">Open a Tidewalk wholesale account</h2>
          <p className="mt-1 text-sm text-muted">Contract pricing, case-pack ordering, net terms and a dedicated sales rep. Applications are reviewed within 2 business days.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/organization-application" className={btn.primary}>
            Request to buy
          </Link>
          <Link href="/login" className={btn.secondary}>
            Sign in
          </Link>
        </div>
      </div>
    </section>
  );
}
