import Link from "next/link";
import { redirect } from "next/navigation";
import { deleteSavedCart, loadSavedCart, toggleWishlist } from "@/app/actions";
import { Alert, Card, PageHeader, Stars, btn } from "@/components/account/ui";
import { catalogQuery, priceCart } from "@/lib/commerce";
import { getData } from "@/lib/data";
import { demo } from "@/lib/data/demo-store";
import { normalizeTiers } from "@/lib/domain/pricing";
import { formatDate, formatUsd } from "@/lib/format";
import { str, type SearchParams } from "@/lib/params";
import { getSession } from "@/lib/session";

export const metadata = { title: "Saved carts and favorites" };

export default async function ListsPage({ searchParams }: { searchParams: SearchParams }) {
  const s = await getSession();
  if (!s) redirect("/login");
  if (!s.context) redirect("/assisted");
  const ctx = s.context;
  const sp = await searchParams;
  const owner = s.buyer?.id ?? s.user.id;
  const saved = demo().savedCarts.filter((c) => c.ownerId === owner);
  const pricedSaved = await Promise.all(saved.map(async (c) => ({ cart: c, priced: await priceCart(ctx, c.lines) })));
  const favIds = [...(demo().wishlists.get(owner) ?? [])];
  const res = await getData().searchProducts(catalogQuery(ctx));
  const favorites = res.products.filter((p) => favIds.includes(p.id));

  return (
    <div data-capability="03">
      <PageHeader capability="Capability 3 · Find and buy" title="Saved carts and favorites" />
      {str(sp.saved) ? <Alert tone="green">Cart saved. It was emptied so you can start a new one.</Alert> : null}
      <div className="grid gap-4 xl:grid-cols-2">
        <Card title={`Saved carts and order guides (${saved.length})`}>
          {saved.length === 0 ? (
            <p className="text-sm text-slate-600">No saved carts. Save one from the cart page or add sizes to a list from a product page.</p>
          ) : (
            <table className="dense w-full text-sm">
              <thead><tr><th>Name</th><th>Saved</th><th className="num">Units</th><th className="num">Value now</th><th /></tr></thead>
              <tbody>
                {pricedSaved.map(({ cart, priced }) => (
                  <tr key={cart.id}>
                    <td className="font-medium">{cart.name}</td>
                    <td>{formatDate(cart.createdAt)}</td>
                    <td className="num">{cart.lines.reduce((n, l) => n + l.quantity, 0)}</td>
                    <td className="num">{formatUsd(priced.total)}</td>
                    <td className="flex justify-end gap-1">
                      <form action={loadSavedCart}><input type="hidden" name="id" value={cart.id} /><button className={`${btn.primary} py-1 text-xs`}>Add to cart</button></form>
                      <form action={deleteSavedCart}><input type="hidden" name="id" value={cart.id} /><button className={`${btn.danger} py-1 text-xs`}>Delete</button></form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
        <Card title={`Favorites (${favorites.length})`}>
          {favorites.length === 0 ? (
            <p className="text-sm text-slate-600">No favorites yet. Use the heart on any product.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {favorites.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                  <div>
                    <Link href={`/products/${p.id}`} className="font-medium hover:underline">{p.name}</Link>
                    <div><Stars rating={p.rating} count={p.reviewCount} /></div>
                  </div>
                  <span className="tabular-nums">{formatUsd(normalizeTiers(p.prices[ctx.priceList.id] ?? [])[0]?.unitPrice ?? 0)}</span>
                  <form action={toggleWishlist}><input type="hidden" name="productId" value={p.id} /><button className="text-xs text-red-700 hover:underline">Remove</button></form>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
