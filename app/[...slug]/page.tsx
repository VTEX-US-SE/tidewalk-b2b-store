import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { LoginForPrice } from "@/components/store/AddToCart";
import { LockIcon } from "@/components/store/icons";
import { DeliveryEstimate } from "@/components/store/pdp/DeliveryEstimate";
import { Gallery } from "@/components/store/pdp/Gallery";
import { SkuMatrix, type MatrixSku } from "@/components/store/pdp/SkuMatrix";
import { Listing, ListingSkeleton } from "@/components/store/plp/Listing";
import { ProductTile } from "@/components/store/ProductCard";
import { Breadcrumb, Card, PageSkeleton, Pill, Skeleton } from "@/components/store/ui";
import { CROSS_SELLING_QUERY, PRICE_TIERS_QUERY } from "@/lib/graphql/operations";
import { getProduct, searchProducts, type PdpData } from "@/lib/store/catalog";
import { formatCents, formatMoney } from "@/lib/store/product";
import { getCategories, gqlPublic, type CategoryNode } from "@/lib/store/public";
import { getViewer, gqlOrNull } from "@/lib/store/server";

type Params = { slug: string[] };
type Search = Record<string, string | string[] | undefined>;

const isPdp = (slug: string[]) => slug.length === 2 && slug[1] === "p";

function findPath(tree: CategoryNode[], segments: string[]): CategoryNode[] | null {
  const trail: CategoryNode[] = [];
  let level = tree;
  for (let i = 0; i < segments.length; i++) {
    const want = "/" + segments.slice(0, i + 1).join("/");
    const node = level.find((n) => n.slug.toLowerCase() === want.toLowerCase());
    if (!node) return null;
    trail.push(node);
    level = node.children;
  }
  return trail;
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  if (isPdp(slug)) {
    const p = await getProduct(slug[0]).catch(() => null);
    return p ? { title: p.isVariantOf.name || p.name, description: p.seo?.description || undefined } : { title: "Product not found" };
  }
  const trail = findPath(await getCategories().catch(() => []), slug);
  return { title: trail ? trail[trail.length - 1].name : "Not found" };
}

export default function CatchAll({ params, searchParams }: { params: Promise<Params>; searchParams: Promise<Search> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Resolve params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Resolve({ params, searchParams }: { params: Promise<Params>; searchParams: Promise<Search> }) {
  const { slug } = await params;
  if (isPdp(slug)) return <ProductPage slug={slug[0]} />;
  const trail = findPath(await getCategories(), slug);
  if (!trail) notFound();
  const sp = await searchParams;
  return (
    <Suspense fallback={<ListingSkeleton />}>
      <Listing
        title={trail[trail.length - 1].name}
        crumbs={trail.map((n, i) => ({ label: n.name, href: i < trail.length - 1 ? n.slug : undefined }))}
        categoryPath={slug.map((s) => s.toLowerCase())}
        searchParams={sp}
        basePath={"/" + slug.join("/")}
      />
    </Suspense>
  );
}

// ---------------------------------------------------------------- PDP

async function ProductPage({ slug }: { slug: string }) {
  const product = await getProduct(slug);
  if (!product) notFound();
  const viewer = await getViewer();
  const name = product.isVariantOf.name || product.name;
  const crumbs = product.breadcrumbList.itemListElement
    .slice(0, -1)
    .map((c) => ({ label: c.name, href: new URL(c.item, "https://x").pathname }));
  const offer = product.offers.offers[0];
  const current = product.items.find((i) => i.itemId === product.sku) ?? product.items[0];
  const refId = current?.referenceId?.find((r) => r.Key === "RefId")?.Value ?? product.sku;
  const inStock = product.items.some((i) => i.sellers.some((s) => s.commertialOffer.AvailableQuantity > 0));
  const casePack = current?.unitMultiplier && current.unitMultiplier > 1 ? current.unitMultiplier : 1;

  return (
    <div className="bg-white">
      <div className="container-store pb-16">
        <Breadcrumb items={[...crumbs, { label: name }]} />
        <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
          <Card className="grid gap-6 p-5 md:grid-cols-2">
            <Gallery images={product.image.map((i) => ({ url: i.url, alt: i.alternateName }))} name={name} />
            <div>
              <h1 className="font-display text-2xl font-semibold text-ink">{name}</h1>
              <p className="mt-1 text-sm text-muted">
                Ref ID: <span className="font-medium text-ink">{refId}</span>
                {product.gtin && <span className="ml-3">GTIN: {product.gtin}</span>}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {product.brand?.name && <Pill tone="info">{product.brand.name}</Pill>}
                <Pill tone={inStock ? "success" : "danger"}>{inStock ? "In stock" : "Out of stock"}</Pill>
                {casePack > 1 && <Pill tone="brand">Case pack {casePack}</Pill>}
                <Pill>{product.items.length} sizes / variants</Pill>
              </div>
              <VariantSummary product={product} />
            </div>
          </Card>
          <Card className="h-fit p-6">
            {viewer ? (
              <MemberBuyBox product={product} />
            ) : (
              <div className="text-center">
                <LockIcon size={22} className="mx-auto text-brand" />
                <p className="mt-2 font-display text-lg font-semibold text-ink">Price visible to registered buyers only</p>
                <hr className="my-4 border-line" />
                <p className="mb-4 text-sm text-muted">Sign in to see your contract pricing, volume discounts, delivery options and checkout.</p>
                <LoginForPrice next={`/${slug}/p`} full />
                <p className="mt-4 text-xs text-muted">
                  New to Tidewalk?{" "}
                  <Link href="/organization-application" className="font-medium text-brand hover:underline">
                    Request to buy
                  </Link>
                </p>
              </div>
            )}
            {viewer && offer && <div className="mt-4"><DeliveryEstimate skuId={product.sku} seller={offer.seller.identifier} quantity={casePack} /></div>}
          </Card>
        </div>

        {viewer && (
          <section className="mt-8">
            <h2 className="mb-1 font-display text-xl text-ink">Order by size</h2>
            <p className="mb-4 text-sm text-muted">Enter quantities for each size and add the whole run at once.</p>
            <Suspense fallback={<Skeleton className="h-64" />}>
              <Matrix product={product} />
            </Suspense>
          </section>
        )}

        <Card className="mt-8 p-6">
          <h2 className="border-b-2 border-brand pb-2 font-display text-lg text-brand">Product details</h2>
          {product.description && (
            <>
              <h3 className="mt-5 font-semibold text-ink">Description</h3>
              <div className="prose mt-2 max-w-none text-sm text-body" dangerouslySetInnerHTML={{ __html: product.description }} />
            </>
          )}
          {product.properties.length > 0 && (
            <>
              <h3 className="mt-6 font-semibold text-ink">Attributes</h3>
              <dl className="mt-2 grid gap-x-8 text-sm md:grid-cols-2">
                {product.properties
                  .filter((p) => p.values.length && !/^sellerid$/i.test(p.name))
                  .map((p) => (
                    <div key={p.name} className="grid grid-cols-2 border-b border-line">
                      <dt className="bg-panel px-3 py-2 text-muted">{p.name}</dt>
                      <dd className="px-3 py-2 font-medium text-ink">{p.values.join(", ")}</dd>
                    </div>
                  ))}
              </dl>
            </>
          )}
        </Card>

        <Suspense fallback={null}>
          <AlsoSaw productId={product.isVariantOf.productGroupID} loggedIn={Boolean(viewer)} />
        </Suspense>
      </div>
    </div>
  );
}

function VariantSummary({ product }: { product: PdpData }) {
  const dims = new Map<string, Set<string>>();
  for (const it of product.items) for (const v of it.variations) for (const val of v.values) (dims.get(v.name) ?? dims.set(v.name, new Set()).get(v.name)!).add(val);
  if (!dims.size) return null;
  return (
    <dl className="mt-5 space-y-3 text-sm">
      {[...dims].map(([k, vals]) => (
        <div key={k}>
          <dt className="eyebrow text-[11px] text-muted">{k}</dt>
          <dd className="mt-1.5 flex flex-wrap gap-1.5">
            {[...vals].map((v) => (
              <span key={v} className="rounded border border-line px-2 py-1 text-xs text-ink">
                {v}
              </span>
            ))}
          </dd>
        </div>
      ))}
    </dl>
  );
}

async function MemberBuyBox({ product }: { product: PdpData }) {
  const offer = product.offers.offers[0];
  const tiers = await gqlOrNull<{ priceTiers: { skuId: string; priceTable: string | null; tiers: { minQuantity: number; unitPriceCents: number }[] }[] }>(
    PRICE_TIERS_QUERY,
    { skuIds: [product.sku] },
  ).catch(() => null);
  const t = tiers?.priceTiers[0];
  return (
    <div>
      <p className="eyebrow text-[11px] text-muted">Your price</p>
      <p className="mt-1 flex items-baseline gap-2">
        <span className="font-display text-3xl font-semibold text-ink">{offer && offer.price > 0 ? formatMoney(offer.price) : "—"}</span>
        <span className="text-sm text-muted">per unit</span>
      </p>
      {offer && offer.listPrice > offer.price && <p className="text-sm text-subtle line-through">MSRP {formatMoney(offer.listPrice)}</p>}
      {t && t.tiers.length > 0 ? (
        <div className="mt-5">
          <p className="mb-2 text-sm font-medium text-ink">Volume pricing · {t.priceTable}</p>
          <table className="data">
            <thead>
              <tr>
                <th>Quantity</th>
                <th className="text-right">Unit price</th>
              </tr>
            </thead>
            <tbody>
              {t.tiers.map((x, i) => (
                <tr key={x.minQuantity}>
                  <td>
                    {x.minQuantity}
                    {t.tiers[i + 1] ? `–${t.tiers[i + 1].minQuantity - 1}` : "+"}
                  </td>
                  <td className="text-right font-medium">{formatCents(x.unitPriceCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-4 rounded-md bg-panel p-3 text-xs text-muted">Volume discounts are applied in the cart according to your contract.</p>
      )}
      <a href="#order-by-size" className="sr-only">
        Order by size
      </a>
    </div>
  );
}

async function Matrix({ product }: { product: PdpData }) {
  const ids = product.items.map((i) => i.itemId).slice(0, 50);
  const tiers = await gqlOrNull<{ priceTiers: { skuId: string; tiers: { minQuantity: number; unitPriceCents: number }[] }[] }>(PRICE_TIERS_QUERY, {
    skuIds: ids,
  }).catch(() => null);
  const bySku = new Map((tiers?.priceTiers ?? []).map((t) => [t.skuId, t.tiers]));
  const skus: MatrixSku[] = product.items.map((it) => {
    const seller = it.sellers.find((s) => s.sellerDefault) ?? it.sellers[0];
    return {
      skuId: it.itemId,
      name: it.name,
      refId: it.referenceId?.find((r) => r.Key === "RefId")?.Value ?? null,
      variations: it.variations.map((v) => ({ name: v.name, value: v.values.join(", ") })),
      price: seller?.commertialOffer.Price ?? 0,
      stock: seller?.commertialOffer.AvailableQuantity ?? 0,
      seller: seller?.sellerId ?? "1",
      casePack: it.unitMultiplier > 1 ? it.unitMultiplier : 1,
      tiers: bySku.get(it.itemId) ?? [],
    };
  });
  return (
    <div id="order-by-size">
      <SkuMatrix skus={skus} productName={product.isVariantOf.name || product.name} defaultSkuId={product.sku} />
    </div>
  );
}

async function AlsoSaw({ productId, loggedIn }: { productId: string; loggedIn: boolean }) {
  const ids = await gqlPublic<{ crossSellingProductIds: string[] }>(CROSS_SELLING_QUERY, { productId, kind: "whosawalsosaw" })
    .then((d) => d.crossSellingProductIds.slice(0, 8))
    .catch(() => [] as string[]);
  if (!ids.length) return null;
  // Intelligent Search resolves "product:id1;id2" to those products (FastStore's `products` query doesn't on this account).
  const cards = await searchProducts({ term: `product:${ids.join(";")}`, first: 8 })
    .then((r) => r.products.filter((p) => p.productId !== productId))
    .catch(() => []);
  if (!cards.length) return null;
  return (
    <section className="mt-12">
      <h2 className="mb-5 font-display text-2xl text-ink">People also saw</h2>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {cards.slice(0, 4).map((p) => (
          <ProductTile key={p.productId} p={p} loggedIn={loggedIn} />
        ))}
      </div>
    </section>
  );
}
