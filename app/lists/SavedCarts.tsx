"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { btn, Card, EmptyState, Pill } from "@/components/store/ui";
import { gql, GraphQLRequestError } from "@/lib/graphql/client";
import {
  DELETE_SAVED_CART_MUTATION,
  RESTORE_SAVED_CART_MUTATION,
  UPDATE_SAVED_CART_MUTATION,
  type B2BSavedCart,
} from "@/lib/graphql/operations";
import { formatDate } from "@/lib/store/product";

export function SavedCarts({ initial }: { initial: B2BSavedCart[] }) {
  const router = useRouter();
  // Master Data search lags a few seconds, so the list is kept client-side after each mutation.
  const [carts, setCarts] = useState(initial);
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function run(key: string, fn: () => Promise<void>) {
    setBusy(key);
    setMsg(null);
    try {
      await fn();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof GraphQLRequestError ? err.message : "Action failed." });
    } finally {
      setBusy(null);
    }
  }

  const replace = (c: B2BSavedCart) => setCarts((cs) => cs.map((x) => (x.id === c.id ? c : x)));

  if (!carts.length) {
    return (
      <EmptyState title="No saved carts yet">
        From your cart choose “Save as saved cart”, or use “Save to list” on a product&apos;s size run. Saved carts are great for weekly replenishment.
      </EmptyState>
    );
  }

  return (
    <div className="space-y-3">
      {msg && <p role="status" className={`text-sm ${msg.ok ? "text-success" : "text-danger"}`}>{msg.text}</p>}
      {carts.map((c) => (
        <Card key={c.id}>
          <div className="flex flex-col gap-3 p-4 md:flex-row md:items-center">
            <button onClick={() => setOpen(open === c.id ? null : c.id)} aria-expanded={open === c.id} className="min-w-0 flex-1 text-left">
              <p className="flex flex-wrap items-center gap-2 font-medium text-ink">
                {c.name}
                <Pill tone={c.visibility === "organization" ? "info" : "neutral"}>{c.visibility === "organization" ? "Shared" : "Private"}</Pill>
                {!c.isOwner && <span className="text-xs text-muted">by {c.ownerEmail}</span>}
              </p>
              <p className="mt-0.5 text-xs text-muted">
                {c.itemCount} SKUs · {c.totalQuantity} units · updated {formatDate(c.updatedAt)}
              </p>
            </button>
            <div className="flex flex-wrap gap-2">
              <button
                disabled={!!busy}
                className={btn.primary}
                onClick={() =>
                  run(`restore-${c.id}`, async () => {
                    await gql(RESTORE_SAVED_CART_MUTATION, { id: c.id, mode: "MERGE" });
                    setMsg({ ok: true, text: `"${c.name}" added to your cart.` });
                    router.refresh();
                  })
                }
              >
                {busy === `restore-${c.id}` ? "Adding…" : "Add to cart"}
              </button>
              <button
                disabled={!!busy}
                className={btn.secondary}
                onClick={() =>
                  run(`replace-${c.id}`, async () => {
                    if (!window.confirm("Replace your current cart with this saved cart?")) return;
                    await gql(RESTORE_SAVED_CART_MUTATION, { id: c.id, mode: "REPLACE" });
                    router.push("/cart");
                  })
                }
              >
                Replace cart
              </button>
              {c.isOwner && (
                <>
                  <button
                    disabled={!!busy}
                    className={btn.secondary}
                    onClick={() =>
                      run(`share-${c.id}`, async () => {
                        const { updateSavedCart } = await gql<{ updateSavedCart: B2BSavedCart }>(UPDATE_SAVED_CART_MUTATION, {
                          id: c.id,
                          visibility: c.visibility === "organization" ? "private" : "organization",
                        });
                        replace(updateSavedCart);
                      })
                    }
                  >
                    {c.visibility === "organization" ? "Make private" : "Share with org"}
                  </button>
                  <button
                    disabled={!!busy}
                    className={btn.secondary}
                    onClick={() =>
                      run(`rename-${c.id}`, async () => {
                        const name = window.prompt("New name", c.name);
                        if (!name || name === c.name) return;
                        const { updateSavedCart } = await gql<{ updateSavedCart: B2BSavedCart }>(UPDATE_SAVED_CART_MUTATION, { id: c.id, name });
                        replace(updateSavedCart);
                      })
                    }
                  >
                    Rename
                  </button>
                  <button
                    disabled={!!busy}
                    className={btn.danger}
                    onClick={() =>
                      run(`delete-${c.id}`, async () => {
                        if (!window.confirm(`Delete "${c.name}"?`)) return;
                        await gql(DELETE_SAVED_CART_MUTATION, { id: c.id });
                        setCarts((cs) => cs.filter((x) => x.id !== c.id));
                      })
                    }
                  >
                    Delete
                  </button>
                </>
              )}
            </div>
          </div>
          {open === c.id && (
            <div className="border-t border-line">
              <table className="data">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>SKU</th>
                    <th className="text-right">Quantity</th>
                  </tr>
                </thead>
                <tbody>
                  {c.items.map((i) => (
                    <tr key={`${i.skuId}-${i.seller}`}>
                      <td>{i.name ?? "—"}</td>
                      <td className="text-muted">{i.skuId}</td>
                      <td className="text-right">{i.quantity}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ))}
    </div>
  );
}
