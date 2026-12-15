import Image from "next/image";
import Link from "next/link";

import { formatMoney, type ProductCardView } from "@/lib/store/product";

import { AddToCart, LoginForPrice } from "./AddToCart";
import { Pill } from "./ui";

function Price({ p }: { p: ProductCardView }) {
  if (p.price === null) return <span className="text-sm text-muted">Price on request</span>;
  return (
    <span className="flex items-baseline gap-2">
      <span className="text-lg font-semibold text-ink">{formatMoney(p.price)}</span>
      {p.listPrice && <span className="text-sm text-subtle line-through">{formatMoney(p.listPrice)}</span>}
      <span className="text-xs text-muted">per unit</span>
    </span>
  );
}

/** Grid tile (home shelves, related products). */
export function ProductTile({ p, loggedIn }: { p: ProductCardView; loggedIn: boolean }) {
  return (
    <article className="group flex flex-col overflow-hidden rounded-card border border-line bg-white">
      <Link href={p.href} className="relative block aspect-square bg-[#f4f1ea]">
        {p.image && (
          <Image src={p.image} alt={p.imageAlt} fill sizes="(min-width:1024px) 25vw, 50vw" className="object-contain p-4 transition-opacity group-hover:opacity-80" />
        )}
      </Link>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <Link href={p.href} className="line-clamp-2 min-h-[2.75rem] font-display text-[15px] font-medium leading-snug text-ink hover:text-brand">
          {p.name}
        </Link>
        <div className="mt-auto">
          {loggedIn ? (
            <div className="space-y-2">
              <Price p={p} />
              <Link href={p.href} className="inline-flex w-full items-center justify-center rounded-lg border border-brand px-4 py-2 text-sm font-medium text-brand hover:bg-brand hover:text-white">
                View item
              </Link>
            </div>
          ) : (
            <Link href={`/login?next=${encodeURIComponent(p.href)}`} className="eyebrow inline-block border border-brand px-3 py-1.5 text-[11px] text-brand hover:bg-brand hover:text-white">
              Log in for pricing
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}

/** PLP list row (reference: ListingProductCard). */
export function ProductRow({ p, loggedIn }: { p: ProductCardView; loggedIn: boolean }) {
  return (
    <article className="flex flex-col gap-4 border-b border-line py-5 sm:flex-row sm:items-center">
      <Link href={p.href} className="relative h-24 w-24 shrink-0 overflow-hidden rounded-md bg-[#f4f1ea]">
        {p.image && <Image src={p.image} alt={p.imageAlt} fill sizes="96px" className="object-contain p-1.5" />}
      </Link>
      <div className="min-w-0 flex-1">
        <Link href={p.href} className="font-display text-[17px] font-medium text-ink hover:text-brand">
          {p.name}
        </Link>
        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted">
          {p.brand && <Pill tone="info">{p.brand}</Pill>}
          <span>SKU {p.skuId}</span>
          {p.casePack > 1 && <span>· Case pack {p.casePack}</span>}
          <span className={p.inStock ? "text-success" : "text-danger"}>· {p.inStock ? "In stock" : "Out of stock"}</span>
        </div>
        {loggedIn && (
          <div className="mt-2">
            <Price p={p} />
          </div>
        )}
      </div>
      <div className="shrink-0">
        {loggedIn ? (
          <AddToCart skuId={p.skuId} seller={p.seller} casePack={p.casePack} disabled={!p.inStock} compact />
        ) : (
          <LoginForPrice next={p.href} />
        )}
      </div>
    </article>
  );
}
