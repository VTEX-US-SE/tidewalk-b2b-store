"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { btn, Card } from "@/components/store/ui";
import { gql, GraphQLRequestError } from "@/lib/graphql/client";
import { QUICK_ORDER_MUTATION, type B2BCart } from "@/lib/graphql/operations";
import { formatCents } from "@/lib/store/product";

interface Result {
  added: number;
  errors: { line: number; sku: string | null; message: string }[];
  cart: B2BCart | null;
}

export function QuickOrderForm() {
  const router = useRouter();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!text.trim()) return setError("Paste at least one line.");
    setBusy(true);
    setError(null);
    try {
      const { quickOrder } = await gql<{ quickOrder: Result }>(QUICK_ORDER_MUTATION, { text });
      setResult(quickOrder);
      if (quickOrder.added) router.refresh();
    } catch (err) {
      setError(err instanceof GraphQLRequestError ? err.message : "Could not process the list.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <Card className="p-5">
        <label htmlFor="lines" className="text-sm font-medium text-ink">
          SKU or reference code, quantity — one per line
        </label>
        <textarea
          id="lines"
          rows={12}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={"31, 12\n32, 12\nTW-REF-001\t24"}
          className="mt-2 w-full rounded-lg border border-[#ccc] p-3 font-mono text-sm focus:border-brand focus:outline-none"
        />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-sm">
            <label className={`${btn.secondary} cursor-pointer`}>
              Upload CSV
              <input
                type="file"
                accept=".csv,.txt,text/csv"
                className="sr-only"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  if (file.size > 500_000) return setError("File too large (max 500 KB).");
                  const content = await file.text();
                  setText(content.replace(/^sku\s*[,;\t]\s*quantity\s*\r?\n/i, ""));
                }}
              />
            </label>
            <a href="/quick-order/template.csv" className={btn.ghost}>
              Download template
            </a>
          </div>
          <button onClick={submit} disabled={busy} className={btn.primary}>
            {busy ? "Adding…" : "Add all to cart"}
          </button>
        </div>
        {error && <p className="mt-3 text-sm text-danger">{error}</p>}
      </Card>

      <Card className="h-fit p-5">
        <h2 className="font-display text-lg text-ink">Result</h2>
        {!result ? (
          <p className="mt-2 text-sm text-muted">Lines are checked against the catalog. Case packs and your contract prices are applied in the cart.</p>
        ) : (
          <div className="mt-3 space-y-3 text-sm">
            <p className="text-success">
              {result.added} line{result.added === 1 ? "" : "s"} added to cart.
            </p>
            {result.errors.length > 0 && (
              <ul className="space-y-1 rounded-md bg-danger-bg p-3 text-xs text-danger">
                {result.errors.map((e, i) => (
                  <li key={i}>
                    Line {e.line}: {e.message}
                  </li>
                ))}
              </ul>
            )}
            {result.cart && (
              <div className="rounded-md bg-panel p-3">
                <p>
                  Cart: <span className="font-semibold">{result.cart.totalQuantity} units</span> · {formatCents(result.cart.totalCents)}
                </p>
                <Link href="/cart" className={`${btn.primary} mt-3 w-full`}>
                  Review cart
                </Link>
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
