import { deleteSavedCart, loadSavedCart } from "@/app/actions";
import { b2bGate, BffProblem, Empty, read } from "@/components/account/B2bState";
import { Alert, Card, PageHeader, btn } from "@/components/account/ui";
import type { SkuQuantity } from "@/lib/bff/contract";
import { formatDate } from "@/lib/format";
import { str, type SearchParams } from "@/lib/params";

export const metadata = { title: "Lists and saved carts" };

function Items({ items }: { items: SkuQuantity[] }) {
  return <span className="text-xs text-[var(--tw-muted)]">{items.length} SKUs · {items.reduce((n, i) => n + i.quantity, 0)} units</span>;
}

export default async function ListsPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const header = (
    <PageHeader
      capability="Capabilities 3 and 4 · Saved carts and lists"
      title="Lists and saved carts"
      subtitle="Order guides, favorites and saved carts. Add any of them to the cart in one click."
    />
  );
  const g = await b2bGate("your lists and saved carts");
  if (!g.ok) return <div data-capability="03">{header}{g.view}</div>;
  const [lists, carts] = await Promise.all([read(() => g.bff.listShoppingLists()), read(() => g.bff.listSavedCarts())]);

  return (
    <div data-capability="03">
      {header}
      {str(sp.error) ? <Alert tone="red">{str(sp.error)}</Alert> : null}
      {str(sp.saved) ? <Alert tone="green">Saved &quot;{str(sp.saved)}&quot;.</Alert> : null}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Shopping lists">
          {lists.data === null ? <BffProblem message={lists.error ?? ""} /> : lists.data.filter((l) => l.items.length).length === 0 ? <Empty>No lists yet. On a product page, use &quot;Add to list&quot;.</Empty> : (
            <table className="dense w-full">
              <thead><tr><th>List</th><th>Created</th><th /></tr></thead>
              <tbody>
                {lists.data.filter((l) => l.items.length).map((l) => (
                  <tr key={l.id}>
                    <td className="font-semibold">{l.name}<div><Items items={l.items} /></div></td>
                    <td>{formatDate(l.createdAt)}</td>
                    <td className="flex flex-wrap gap-2">
                      <form action={loadSavedCart}><input type="hidden" name="items" value={JSON.stringify(l.items)} /><button className={btn.primary}>Add to cart</button></form>
                      <form action={deleteSavedCart}><input type="hidden" name="listId" value={l.id} /><button className={btn.secondary}>Clear</button></form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
        <Card title="Saved carts">
          {carts.data === null ? <BffProblem message={carts.error ?? ""} /> : carts.data.length === 0 ? <Empty>No saved carts yet. In the cart, use &quot;Save cart&quot;.</Empty> : (
            <table className="dense w-full">
              <thead><tr><th>Saved cart</th><th>Created</th><th /></tr></thead>
              <tbody>
                {carts.data.map((c) => (
                  <tr key={c.id}>
                    <td className="font-semibold">{c.name}<div><Items items={c.items} /></div></td>
                    <td>{formatDate(c.createdAt)}</td>
                    <td><form action={loadSavedCart}><input type="hidden" name="items" value={JSON.stringify(c.items)} /><button className={btn.primary}>Add to cart</button></form></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>
    </div>
  );
}
