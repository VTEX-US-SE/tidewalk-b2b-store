import Link from "next/link";
import { redirect } from "next/navigation";
import { B2bProductTile } from "@/components/b2b/B2bProductTile";
import { netOf, stockAt, swatchOf, tiersOf } from "@/components/b2b/product-view";
import { DEPARTMENTS, catalogHref } from "@/components/b2b/site-nav";
import { Alert, SourceNote } from "@/components/ui";
import { catalogQuery, deliveryView, quotaFor, repForOrganization } from "@/lib/commerce";
import { getData } from "@/lib/data";
import { demo } from "@/lib/data/demo-store";
import type { Product } from "@/lib/domain/types";
import { formatUsd } from "@/lib/format";
import { world } from "@/lib/mock/world";
import { str, type SearchParams } from "@/lib/params";
import { getSession } from "@/lib/session";

export const metadata = { title: "Catalog" };

const CATEGORIES = ["Flip Flops", "Sandals", "Slides", "Espadrilles", "Slippers", "Swimwear", "Accessories"];
const PAGE = 24;
const SORTS: Record<string, string> = {
  recommended: "Recommended",
  best: "Best sellers",
  new: "New releases",
  "price-asc": "Net price: low to high",
  "price-desc": "Net price: high to low",
  margin: "Margin at MSRP",
};
const PRICE_BANDS = [10, 15, 20, 30];

export default async function CatalogPage({ searchParams }: { searchParams: SearchParams }) {
  const s = await getSession();
  if (!s) redirect("/login");
  if (!s.context) redirect("/assisted");
  const ctx = s.context;
  const sp = await searchParams;
  const f = {
    q: str(sp.q),
    dept: DEPARTMENTS.includes(str(sp.dept) as (typeof DEPARTMENTS)[number]) ? str(sp.dept) : "",
    category: CATEGORIES.includes(str(sp.category)) ? str(sp.category) : "",
    color: str(sp.color),
    size: str(sp.size),
    max: str(sp.max),
    stock: str(sp.stock) === "1" ? "1" : "",
    favorites: str(sp.favorites) === "1" ? "1" : "",
    new: str(sp.new) === "1" ? "1" : "",
    sort: SORTS[str(sp.sort)] ? str(sp.sort) : "",
  };
  const view = str(sp.view) === "list" ? "list" : "grid";
  const shown = Math.max(PAGE, Math.floor(Number(str(sp.n)) || PAGE));

  const res = await getData().searchProducts(catalogQuery(ctx, { query: f.q || undefined, category: f.category || undefined }));
  const owner = s.buyer?.id ?? s.user.id;
  const favorites = demo().wishlists.get(owner) ?? new Set<string>();
  const delivery = deliveryView(ctx.unit);
  const rep = repForOrganization(ctx.organization.id);
  const pl = ctx.priceList.id;
  const maxPrice = Number(f.max) || 0;

  // Facet values come from the buyer's scope before the facet itself is applied.
  const scoped = res.products.filter((p) => !f.dept || p.department === f.dept);
  const products = sortProducts(
    scoped.filter((p) => {
      if (f.new && !p.isNew) return false;
      if (f.favorites && !favorites.has(p.id)) return false;
      if (f.color && !p.colors.includes(f.color)) return false;
      if (f.size && !p.skus.some((k) => k.size === f.size)) return false;
      if (maxPrice && netOf(p, pl) > maxPrice * 100) return false;
      if (f.stock && !p.skus.some((k) => k.stock[delivery.home] > 0 && (!f.size || k.size === f.size) && (!f.color || k.color === f.color))) return false;
      return true;
    }),
    f.sort,
    pl,
    ctx.organization.profile,
  );
  const colors = [...new Set(scoped.flatMap((p) => p.colors))].sort();
  const sizes = sortSizes([...new Set(scoped.flatMap((p) => p.skus.map((k) => k.size)))]);
  const categories = CATEGORIES.filter((c) => scoped.some((p) => p.category === c));

  const href = (patch: Record<string, string>) => catalogHref({ ...f, view: view === "list" ? "list" : "", ...patch });
  const here = href({});
  const title = f.q ? `Results for “${f.q}”` : f.new ? "New releases" : [f.dept, f.category || (f.dept ? "" : "All styles")].filter(Boolean).join(" ") || "All styles";
  const active = Object.entries(f).filter(([k, v]) => v && k !== "sort");

  return (
    <div className="tw-container pb-10">
      <nav aria-label="Breadcrumb" className="pt-4 text-[12px]" style={{ color: "var(--tw-muted)" }}>
        <ol className="flex flex-wrap gap-1">
          <li><Link href="/" className="hover:underline">Home</Link> /</li>
          <li><Link href="/catalog" className="hover:underline">Catalog</Link>{f.dept || f.category ? " /" : ""}</li>
          {f.dept ? <li><Link href={catalogHref({ dept: f.dept })} className="hover:underline">{f.dept}</Link>{f.category ? " /" : ""}</li> : null}
          {f.category ? <li aria-current="page">{f.category}</li> : null}
        </ol>
      </nav>

      <header className="flex flex-wrap items-end justify-between gap-3 pb-4 pt-3" data-capability="02">
        <div>
          <h1 className="text-[24px] font-bold uppercase leading-tight md:text-[32px]">{title}</h1>
          <p className="mt-1 text-[13px]" style={{ color: "var(--tw-muted)" }}>
            {ctx.organization.profile} catalog · {ctx.priceList.name} prices · stock at {delivery.homeDc.city}, {delivery.homeDc.state}
          </p>
        </div>
        <form className="flex flex-wrap items-center gap-2 text-[13px] md:gap-3" aria-label="Sort and view">
          {Object.entries(f).filter(([k, v]) => v && k !== "sort").map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
          {view === "list" ? <input type="hidden" name="view" value="list" /> : null}
          <label htmlFor="sort" style={{ color: "var(--tw-muted)" }}>Sort</label>
          <select id="sort" name="sort" defaultValue={f.sort || "recommended"} className="rounded-[4px] border border-[var(--tw-gray-300)] bg-white px-2 py-1.5">
            {Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <button className="tw-btn tw-btn--secondary tw-btn--sm">Apply</button>
          <span className="flex overflow-hidden rounded-[24px] border border-[var(--tw-ink)]" role="group" aria-label="View">
            <Link href={href({ view: "" })} aria-current={view === "grid" ? "page" : undefined} className={`px-3 py-1 ${view === "grid" ? "bg-[var(--tw-ink)]" : ""}`} style={view === "grid" ? { color: "#fff" } : undefined}>Grid</Link>
            <Link href={href({ view: "list" })} aria-current={view === "list" ? "page" : undefined} className={`px-3 py-1 ${view === "list" ? "bg-[var(--tw-ink)]" : ""}`} style={view === "list" ? { color: "#fff" } : undefined}>List</Link>
          </span>
        </form>
      </header>

      {str(sp.added) ? <Alert tone="green">Added {str(sp.added)} pairs to the bag. <Link href="/cart" className="underline">View bag</Link></Alert> : null}
      {str(sp.error) ? <Alert tone="red">{str(sp.error)}</Alert> : null}

      <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
        <div className="self-start border-y border-[var(--tw-gray-300)] lg:border-0">
          <input id="tw-filters" type="checkbox" className="peer sr-only" />
          <label htmlFor="tw-filters" className="flex cursor-pointer items-center justify-between py-3 text-[14px] font-bold lg:hidden">
            <span>{products.length} products | Filter and sort{active.length ? ` (${active.length})` : ""}</span>
            <span aria-hidden="true">+</span>
          </label>
          <aside aria-label="Filters" className="hidden space-y-5 pb-4 text-[13px] peer-checked:block lg:sticky lg:top-24 lg:block">
            <p className="hidden text-[14px] font-bold lg:block">{products.length} products | Filter</p>
            {active.length ? (
              <div className="flex flex-wrap gap-1.5">
                {active.map(([k, v]) => (
                  <Link key={k} href={href({ [k]: "", n: "" })} className="rounded-[24px] border border-[var(--tw-gray-300)] px-2.5 py-1 hover:border-[var(--tw-ink)]">
                    {k === "stock" ? `In stock at ${delivery.homeDc.city}` : k === "new" ? "New releases" : k === "favorites" ? "Favorites" : k === "max" ? `Under $${v}` : v} ✕
                  </Link>
                ))}
                <Link href="/catalog" className="px-1 py-1 underline">Reset</Link>
              </div>
            ) : null}

            <Facet title="Department">
              {DEPARTMENTS.filter((d) => res.products.some((p) => p.department === d)).map((d) => (
                <FacetLink key={d} href={href({ dept: f.dept === d ? "" : d, n: "" })} on={f.dept === d}>{d}</FacetLink>
              ))}
            </Facet>
            <Facet title="Category">
              {categories.map((c) => <FacetLink key={c} href={href({ category: f.category === c ? "" : c, n: "" })} on={f.category === c}>{c}</FacetLink>)}
            </Facet>
            <Facet title="Availability" capability="10">
              <FacetLink href={href({ stock: f.stock ? "" : "1", n: "" })} on={Boolean(f.stock)}>
                In stock at {delivery.homeDc.city}, {delivery.homeDc.state}
              </FacetLink>
              <FacetLink href={href({ new: f.new ? "" : "1", n: "" })} on={Boolean(f.new)}>New releases (allocated)</FacetLink>
              <FacetLink href={href({ favorites: f.favorites ? "" : "1", n: "" })} on={Boolean(f.favorites)}>Favorites</FacetLink>
            </Facet>
            <Facet title="Color">
              <ul className="flex flex-wrap gap-2">
                {colors.map((c) => (
                  <li key={c}>
                    <Link href={href({ color: f.color === c ? "" : c, n: "" })} title={c} aria-label={`Color ${c}`} aria-current={f.color === c ? "true" : undefined}
                      className={`block h-6 w-6 rounded-full border ${f.color === c ? "border-[var(--tw-ink)] ring-2 ring-[var(--tw-ink)] ring-offset-2" : "border-black/20"}`}
                      style={{ background: swatchOf(c) }} />
                  </li>
                ))}
              </ul>
            </Facet>
            <Facet title="Size (US)">
              <ul className="flex flex-wrap gap-1.5">
                {sizes.map((z) => (
                  <li key={z}>
                    <Link href={href({ size: f.size === z ? "" : z, n: "" })} aria-current={f.size === z ? "true" : undefined}
                      className={`block rounded-[4px] border px-2 py-1 text-[12px] ${f.size === z ? "border-[var(--tw-ink)] bg-[var(--tw-ink)] text-white" : "border-[var(--tw-gray-300)] hover:border-[var(--tw-ink)]"}`}>
                      {z.replace(/^US /, "")}
                    </Link>
                  </li>
                ))}
              </ul>
            </Facet>
            <Facet title="Net price">
              {PRICE_BANDS.map((b) => <FacetLink key={b} href={href({ max: f.max === String(b) ? "" : String(b), n: "" })} on={f.max === String(b)}>Under ${b} / pair</FacetLink>)}
            </Facet>
          </aside>
        </div>

        <section aria-label="Products" className="min-w-0">
          {f.q ? <p className="mb-3 text-[13px]">{products.length} results for <strong>{f.q}</strong>. <Link href={href({ q: "" })} className="underline">Clear search</Link></p> : null}
          {products.length === 0 ? (
            <div className="border border-[var(--tw-gray-300)] p-8 text-center text-[14px]">
              <p className="font-bold">No styles match these filters.</p>
              <p className="mt-1" style={{ color: "var(--tw-muted)" }}>Remove a filter, or search for another style or SKU.</p>
              <Link href="/catalog" className="tw-btn tw-btn--secondary mt-4">Reset filters</Link>
            </div>
          ) : view === "list" ? (
            <ListView products={products.slice(0, shown)} pl={pl} home={delivery.home} back={here} />
          ) : (
            <ul className="grid grid-cols-2 gap-x-2 gap-y-6 md:grid-cols-3 xl:grid-cols-4">
              {products.slice(0, shown).map((p) => (
                <li key={p.id}>
                  <B2bProductTile
                    p={p}
                    priceListId={pl}
                    favorite={favorites.has(p.id)}
                    quota={p.isNew && rep ? quotaFor(rep.id, p.id) : null}
                    homeStock={stockAt(p, delivery.home)}
                    dcLabel={delivery.homeDc.city}
                    back={here}
                    canBuy={s.can.buy}
                  />
                </li>
              ))}
            </ul>
          )}

          {products.length ? (
            <div className="mt-10 flex flex-col items-center gap-3 text-[13px]">
              <p style={{ color: "var(--tw-muted)" }}>You&apos;ve viewed {Math.min(shown, products.length)} of {products.length} products</p>
              <div className="h-0.5 w-48 bg-[var(--tw-gray-300)]">
                <div className="h-0.5 bg-[var(--tw-ink)]" style={{ width: `${Math.min(100, (shown / products.length) * 100)}%` }} />
              </div>
              {shown < products.length ? <Link href={href({ n: String(shown + PAGE) })} scroll={false} className="tw-btn tw-btn--secondary">Show more</Link> : null}
            </div>
          ) : null}
          <SourceNote source={res.source} error={res.error} />
        </section>
      </div>
    </div>
  );
}

function Facet({ title, children, capability }: { title: string; children: React.ReactNode; capability?: string }) {
  return (
    <fieldset data-capability={capability} className="border-t border-[var(--tw-gray-300)] pt-3">
      <legend className="mb-2 text-[13px] font-bold uppercase tracking-wide">{title}</legend>
      <div className="flex flex-col gap-1.5">{children}</div>
    </fieldset>
  );
}

function FacetLink({ href, on, children }: { href: string; on: boolean; children: React.ReactNode }) {
  return (
    <Link href={href} aria-current={on ? "true" : undefined} className="flex items-center gap-2 hover:underline">
      <span aria-hidden="true" className={`grid h-4 w-4 shrink-0 place-items-center rounded-[3px] border text-[10px] ${on ? "border-[var(--tw-ink)] bg-[var(--tw-ink)] text-white" : "border-black/30"}`}>{on ? "✓" : ""}</span>
      {children}
    </Link>
  );
}

function ListView({ products, pl, home, back }: { products: Product[]; pl: string; home: "east" | "west"; back: string }) {
  return (
    <div className="overflow-x-auto border border-[var(--tw-gray-300)]">
      <table className="dense w-full text-[13px]">
        <thead>
          <tr><th>Style</th><th className="num">Net</th><th className="num">MSRP</th><th className="num">Margin</th><th>Volume tier</th><th className="num">Case</th><th className="num">At your DC</th><th /></tr>
        </thead>
        <tbody>
          {products.map((p) => {
            const net = netOf(p, pl);
            const next = tiersOf(p, pl).find((t) => t.minQuantity > 1);
            return (
              <tr key={p.id}>
                <td>
                  <Link href={`/products/${encodeURIComponent(p.id)}`} className="font-bold hover:underline">{p.name}</Link>
                  <div className="text-[12px]" style={{ color: "var(--tw-muted)" }}>{p.category} · {p.colors.length} colors{p.isNew ? " · New" : ""}</div>
                </td>
                <td className="num font-bold">{formatUsd(net)}</td>
                <td className="num"><s style={{ color: "var(--tw-muted)" }}>{p.msrp ? formatUsd(p.msrp) : "n/a"}</s></td>
                <td className="num">{p.msrp ? `${Math.round((1 - net / p.msrp) * 100)}%` : "n/a"}</td>
                <td>{next ? `${formatUsd(next.unitPrice)} at ${next.minQuantity}+` : "Single price"}</td>
                <td className="num">{p.casePack}</td>
                <td className="num">{stockAt(p, home).toLocaleString("en-US")}</td>
                <td><Link href={`/products/${encodeURIComponent(p.id)}?back=${encodeURIComponent(back)}`} className="underline">Order sizes</Link></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function sortProducts(list: Product[], sort: string, pl: string, profile: string): Product[] {
  const out = [...list];
  if (sort === "price-asc") return out.sort((a, b) => netOf(a, pl) - netOf(b, pl));
  if (sort === "price-desc") return out.sort((a, b) => netOf(b, pl) - netOf(a, pl));
  if (sort === "margin") return out.sort((a, b) => margin(b, pl) - margin(a, pl));
  if (sort === "new") return out.sort((a, b) => Number(b.isNew) - Number(a.isNew));
  if (sort === "best") {
    const orgs = new Set(world().organizations.filter((o) => o.profile === profile).map((o) => o.id));
    const pairs = new Map<string, number>();
    for (const o of demo().orders) if (orgs.has(o.organizationId)) for (const l of o.lines) pairs.set(l.productId, (pairs.get(l.productId) ?? 0) + l.quantity);
    return out.sort((a, b) => (pairs.get(b.id) ?? 0) - (pairs.get(a.id) ?? 0) || b.reviewCount - a.reviewCount);
  }
  return out;
}

function margin(p: Product, pl: string) {
  return p.msrp ? 1 - netOf(p, pl) / p.msrp : 0;
}

/** US sizes in shoe order: kids (C), youth (Y), then adult by the women's size; letter sizes last. */
function sortSizes(sizes: string[]): string[] {
  const key = (z: string) => {
    const kid = z.match(/^US (\d+(?:\.\d+)?)C/);
    if (kid) return Number(kid[1]);
    const youth = z.match(/^US (\d+(?:\.\d+)?)Y/);
    if (youth) return 20 + Number(youth[1]);
    const adult = z.match(/^US W (\d+(?:\.\d+)?)/);
    if (adult) return 40 + Number(adult[1]);
    return 100 + ["XS", "S", "M", "L", "XL"].indexOf(z);
  };
  return sizes.sort((a, b) => key(a) - key(b));
}
