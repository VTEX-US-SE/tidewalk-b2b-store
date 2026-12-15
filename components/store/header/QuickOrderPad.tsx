"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { gql, GraphQLRequestError } from "@/lib/graphql/client";
import { QUICK_ORDER_MUTATION } from "@/lib/graphql/operations";

const EMPTY = () => Array.from({ length: 4 }, () => ({ sku: "", qty: "" }));

/** Reference store's "Quick Order Pad": four SKU/RefId + quantity rows, add all to cart. */
export function QuickOrderPad({ loggedIn, onDone }: { loggedIn: boolean; onDone?: () => void }) {
  const router = useRouter();
  const [rows, setRows] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  if (!loggedIn) {
    return (
      <div className="p-3 text-sm">
        <p className="font-medium text-ink">Order by SKU in seconds</p>
        <p className="mt-1 text-muted">Sign in with your buyer account to use the quick order pad.</p>
        <Link href="/login?next=/quick-order" onClick={onDone} className="mt-3 inline-block rounded-lg bg-brand px-4 py-2 text-white hover:bg-brand-hover">
          Sign in
        </Link>
      </div>
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const lines = rows.filter((r) => r.sku.trim()).map((r) => `${r.sku.trim()},${r.qty.trim() || "1"}`);
    if (!lines.length) return setMessage({ tone: "error", text: "Enter at least one SKU." });
    setBusy(true);
    setMessage(null);
    try {
      const { quickOrder } = await gql<{ quickOrder: { added: number; errors: { line: number; message: string }[] } }>(
        QUICK_ORDER_MUTATION,
        { text: lines.join("\n") },
      );
      const errs = quickOrder.errors.map((x) => x.message).join(" ");
      setMessage({
        tone: quickOrder.errors.length ? "error" : "ok",
        text: `${quickOrder.added} line${quickOrder.added === 1 ? "" : "s"} added to cart.${errs ? ` ${errs}` : ""}`,
      });
      if (quickOrder.added) {
        setRows(EMPTY);
        router.refresh();
      }
    } catch (err) {
      setMessage({ tone: "error", text: err instanceof GraphQLRequestError ? err.message : "Could not add items." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="p-2">
      <div className="mb-2 grid grid-cols-[1fr_72px] gap-2 text-xs font-medium uppercase tracking-wide text-muted">
        <span>SKU or reference</span>
        <span>Qty</span>
      </div>
      {rows.map((r, i) => (
        <div key={i} className="mb-2 grid grid-cols-[1fr_72px] gap-2">
          <input
            aria-label={`SKU line ${i + 1}`}
            value={r.sku}
            onChange={(e) => setRows((rs) => rs.map((x, j) => (j === i ? { ...x, sku: e.target.value } : x)))}
            className="h-9 rounded-md border border-line px-2 text-sm focus:border-brand focus:outline-none"
            placeholder="e.g. 31"
          />
          <input
            aria-label={`Quantity line ${i + 1}`}
            inputMode="numeric"
            value={r.qty}
            onChange={(e) => setRows((rs) => rs.map((x, j) => (j === i ? { ...x, qty: e.target.value.replace(/\D/g, "") } : x)))}
            className="h-9 rounded-md border border-line px-2 text-sm focus:border-brand focus:outline-none"
            placeholder="1"
          />
        </div>
      ))}
      {message && (
        <p role="status" className={`mb-2 text-xs ${message.tone === "ok" ? "text-success" : "text-danger"}`}>
          {message.text}
        </p>
      )}
      <div className="flex items-center justify-between gap-2">
        <Link href="/quick-order" onClick={onDone} className="text-xs font-medium text-brand underline-offset-2 hover:underline">
          Bulk upload / paste list
        </Link>
        <button disabled={busy} className="rounded-lg bg-brand px-4 py-2 text-sm text-white hover:bg-brand-hover disabled:bg-line disabled:text-subtle">
          {busy ? "Adding…" : "Add to cart"}
        </button>
      </div>
    </form>
  );
}
