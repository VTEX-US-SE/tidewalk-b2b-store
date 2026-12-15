import Link from "next/link";
import { redirect } from "next/navigation";
import { addCases, toggleWishlist } from "@/app/actions";
import { Alert, Badge, Card, PageHeader, SourceNote, Stars, btn, input } from "@/components/ui";
import { catalogQuery, deliveryView, quotaFor, repForOrganization } from "@/lib/commerce";
import { getData } from "@/lib/data";
import { demo } from "@/lib/data/demo-store";
import { normalizeTiers, tierSavingsPct } from "@/lib/domain/pricing";
import type { Category, Product } from "@/lib/domain/types";
import { formatUsd } from "@/lib/format";
import { str, type SearchParams } from "@/lib/params";
import { getSession } from "@/lib/session";

export const metadata = { title: "Catalog" };

const CATEGORIES: Category[] = ["Flip Flops", "Sandals", "Slides", "Espadrilles", "Slippers", "Swimwear", "Accessories"];

export default async function CatalogPage({ searchParams }: { searchParams: SearchParams }) {
  const s = await getSession();
  if (!s) redirect("/login");
  if (!s.context) redirect("/assisted");
  const ctx = s.context;
  const sp = await searchParams;
  const q = str(sp.q);
  const category = CATEGORIES.includes(str(sp.category) as Category) ? str(sp.category) : "";
  const color = str(sp.color);
  const size = str(sp.size);
  const maxPrice = Number(str(sp.max)) || 0;
  const inStock = str(sp.stock) === "1";
  const favoritesOnly = str(sp.favorites) === "1";
  const view = str(sp.view) === "list" ? "list" : "grid";

  const res = await getData().searchProducts(catalogQuery(ctx, { query: q, category: category || undefined }));
  const favorites = demo().wishlists.get(s.buyer?.id ?? s.user.id) ?? new Set<string>();
  const delivery = deliveryView(ctx.unit);
  const rep = repForOrganization(ctx.organization.id);

  const allColors = [...new Set(res.products.flatMap((p) => p.colors))].sort();
  const allSizes = [...new Set(res.products.flatMap((p) => p.skus.map((k) => k.size)))];

  const netOf = (p: Product) => normalizeTiers(p.prices[ctx.priceList.id] ?? [])[0]?.unitPrice ?? 0;
  const homeStock = (p: Product, skuFilter = (k: Product["skus"][number]) => Boolean(k)) =>
    p.skus.filter(skuFilter).reduce((n, k) => n + k.stock[delivery.home], 0);

  const products = res.products.filter((p) => {
    if (favoritesOnly && !favorites.has(p.id)) return false;
    if (color && !p.colors.includes(color)) return false;
    if (size && !p.skus.some((k) => k.size === size)) return false;
    if (maxPrice && netOf(p) > maxPrice * 100) return false;
    if (inStock && homeStock(p, (k) => (!size || k.size === size) && (!color || k.color === color)) <= 0) return false;
    return true;
  });

  const qs = new URLSearchParams(Object.entries({ q, category, color, size, max: maxPrice ? String(maxPrice) : "", stock: inStock ? "1" : "", favorites: favoritesOnly ? "1" : "" }).filter(([, v]) => v));
  const back = `/catalog?${new URLSearchParams([...qs, ["view", view]])}`;
  const viewHref = (v: string) => `/catalog?${new URLSearchParams([...qs, ["view", v]])}`;

  return (
    <>
      <PageHeader
        capability="Capabilities 2 and 3 · Catalog and prices by customer, find and buy"
        title="Catalog"
        subtitle={
          <>
            <Badge tone="tide">{ctx.organization.profile}</Badge> {ctx.organization.name} buys the{" "}
            <strong>{ctx.contract.collections.join(", ")}</strong> collections at <strong>{ctx.priceList.name}</strong> prices.
            Stock shown for {delivery.homeDc.name} ({delivery.homeDc.city}, {delivery.homeDc.state}).
          </>
        }
        actions={
          <div className="flex rounded-md border border-slate-300 bg-white text-sm" role="group" aria-label="View">
            <Link href={viewHref("grid")} aria-current={view === "grid" ? "page" : undefined} className={`px-3 py-1.5 ${view === "grid" ? "bg-ink text-white" : ""}`}>Grid</Link>
            <Link href={viewHref("list")} aria-current={view === "list" ? "page" : undefined} className={`px-3 py-1.5 ${view === "list" ? "bg-ink text-white" : ""}`}>List</Link>
          </div>
        }
      />
      {str(sp.added) ? <Alert tone="green">Added {str(sp.added)} units to the cart. <Link href="/cart" className={btn.link}>View cart</Link></Alert> : null}
      {str(sp.error) ? <Alert tone="red">{str(sp.error)}</Alert> : null}

      <div className="grid gap-4 lg:grid-cols-[15rem_1fr]">
        <form className="space-y-3 self-start rounded-lg border border-slate-200 bg-white p-4 text-sm" role="search" aria-label="Filter products">
          <input type="hidden" name="view" value={view} />
          <Field label="Search styles or SKUs" id="q">
            <input id="q" name="q" defaultValue={q} placeholder="e.g. slide, TW-HAR" className={`${input} w-full`} />
          </Field>
          <Field label="Category" id="category">
            <select id="category" name="category" defaultValue={category} className={`${input} w-full`}>
              <option value="">All categories</option>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Color" id="color">
            <select id="color" name="color" defaultValue={color} className={`${input} w-full`}>
              <option value="">Any color</option>
              {allColors.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="US size" id="size">
            <select id="size" name="size" defaultValue={size} className={`${input} w-full`}>
              <option value="">Any size</option>
              {allSizes.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Max net price (USD)" id="max">
            <input id="max" name="max" type="number" min={0} step={1} defaultValue={maxPrice || ""} className={`${input} w-full`} />
          </Field>
          <label className="flex items-center gap-2"><input type="checkbox" name="stock" value="1" defaultChecked={inStock} /> In stock at {delivery.homeDc.city}</label>
          <label className="flex items-center gap-2"><input type="checkbox" name="favorites" value="1" defaultChecked={favoritesOnly} /> Favorites only</label>
          <div className="flex gap-2">
            <button className={btn.primary}>Apply</button>
            <Link href={`/catalog?view=${view}`} className={btn.secondary}>Clear</Link>
          </div>
        </form>

        <div>
          <p className="mb-2 text-sm text-slate-600">{products.length} styles</p>
          {products.length === 0 ? (
            <Card><p className="text-sm text-slate-600">No styles match these filters. Clear a filter or search for another term.</p></Card>
          ) : view === "list" ? (
            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
              <table className="dense w-full text-sm">
                <thead>
                  <tr>
                    <th>Style</th><th className="num">Net</th><th className="num">MSRP</th><th className="num">Margin</th>
                    <th>Volume tier</th><th className="num">Case</th><th className="num">Stock {delivery.homeDc.city}</th><th>Rating</th><th>Add cases</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <Link href={`/products/${p.id}`} className="font-medium hover:underline">{p.name}</Link>
                        <div className="text-xs text-slate-500">{p.category}{p.subcategory ? ` · ${p.subcategory}` : ""} · {p.colors.join(", ")}</div>
                        <ProductBadges p={p} quota={p.isNew && rep ? quotaFor(rep.id, p.id) : null} />
                      </td>
                      <td className="num font-semibold">{formatUsd(netOf(p))}</td>
                      <td className="num text-slate-500">{p.msrp ? formatUsd(p.msrp) : "n/a"}</td>
                      <td className="num">{p.msrp ? `${Math.round((1 - netOf(p) / p.msrp) * 100)}%` : "n/a"}</td>
                      <td><TierHint p={p} priceListId={ctx.priceList.id} /></td>
                      <td className="num">{p.casePack}</td>
                      <td className="num">{homeStock(p).toLocaleString("en-US")}</td>
                      <td><Stars rating={p.rating} count={p.reviewCount} /></td>
                      <td><AddCases p={p} back={back} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {products.map((p) => {
                const fav = favorites.has(p.id);
                return (
                  <li key={p.id}>
                    <Card className="h-full">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs text-slate-500">{p.category}{p.subcategory ? ` · ${p.subcategory}` : ""}</p>
                          <Link href={`/products/${p.id}`} className="font-medium hover:underline">{p.name}</Link>
                          <p className="text-xs text-slate-600">{p.colors.length} {p.colors.length === 1 ? "color" : "colors"}: {p.colors.join(", ")}</p>
                        </div>
                        <form action={toggleWishlist}>
                          <input type="hidden" name="productId" value={p.id} />
                          <button aria-pressed={fav} aria-label={fav ? `Remove ${p.name} from favorites` : `Add ${p.name} to favorites`}
                            className={`text-xl leading-none ${fav ? "text-coral" : "text-slate-300 hover:text-coral"}`}>
                            {fav ? "♥" : "♡"}
                          </button>
                        </form>
                      </div>
                      <div className="mt-1"><Stars rating={p.rating} count={p.reviewCount} /></div>
                      <div className="mt-2 flex items-baseline gap-2">
                        <span className="text-lg font-semibold tabular-nums">{formatUsd(netOf(p))}</span>
                        <span className="text-xs text-slate-500">your net · MSRP {p.msrp ? formatUsd(p.msrp) : "n/a"}</span>
                      </div>
                      <TierHint p={p} priceListId={ctx.priceList.id} />
                      <p className="mt-1 text-xs text-slate-500">
                        Case pack {p.casePack} · {homeStock(p).toLocaleString("en-US")} units at {delivery.homeDc.city}
                      </p>
                      <ProductBadges p={p} quota={p.isNew && rep ? quotaFor(rep.id, p.id) : null} />
                      <div className="mt-3 border-t border-slate-100 pt-3"><AddCases p={p} back={back} /></div>
                    </Card>
                  </li>
                );
              })}
            </ul>
          )}
          <SourceNote source={res.source} error={res.error} />
        </div>
      </div>
    </>
  );
}

function Field({ label, id, children }: { label: string; id: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-xs text-slate-600">{label}</label>
      {children}
    </div>
  );
}

function TierHint({ p, priceListId }: { p: Product; priceListId: string }) {
  const tiers = normalizeTiers(p.prices[priceListId] ?? []);
  if (tiers.length < 2) return <span className="text-xs text-slate-500">Single price</span>;
  const t = tiers[1];
  const best = tiers[tiers.length - 1];
  return (
    <span className="text-xs text-emerald-700">
      {formatUsd(t.unitPrice)} at {t.minQuantity}+ pairs · down to {formatUsd(best.unitPrice)} at {best.minQuantity}+ (-{tierSavingsPct(tiers, best)}%)
    </span>
  );
}

function ProductBadges({ p, quota }: { p: Product; quota: { remaining: number } | null }) {
  if (!p.isNew) return null;
  return (
    <div className="mt-1 flex flex-wrap gap-1">
      <Badge tone="tide">New season</Badge>
      {quota ? <Badge tone={quota.remaining > 0 ? "blue" : "red"}>{quota.remaining} pairs left in allocation</Badge> : null}
    </div>
  );
}

function AddCases({ p, back }: { p: Product; back: string }) {
  return (
    <form action={addCases} className="flex flex-wrap items-center gap-1.5">
      <input type="hidden" name="productId" value={p.id} />
      <input type="hidden" name="casePack" value={p.casePack} />
      <input type="hidden" name="back" value={back} />
      <label className="sr-only" htmlFor={`sku-${p.id}`}>Color and size for {p.name}</label>
      <select id={`sku-${p.id}`} name="skuId" className={`${input} max-w-[13rem] py-1 text-xs`} defaultValue="">
        <option value="" disabled>Color / size</option>
        {p.skus.map((k) => <option key={k.id} value={k.id}>{k.color ? `${k.color}, ` : ""}{k.size}</option>)}
      </select>
      <label className="sr-only" htmlFor={`cases-${p.id}`}>Cases of {p.casePack}</label>
      <input id={`cases-${p.id}`} name="cases" type="number" min={1} defaultValue={1} className={`${input} w-14 py-1 text-xs`} />
      <button className={`${btn.primary} py-1 text-xs`}>Add cases of {p.casePack}</button>
    </form>
  );
}
