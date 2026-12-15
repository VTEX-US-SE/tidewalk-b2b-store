"use client";

import Link from "next/link";
import { useActionState } from "react";
import { quickOrder, type QuickOrderState } from "@/app/actions";

const box = "rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm focus:border-tide focus:outline-none";
const primary = "rounded-md bg-tide px-3 py-1.5 text-sm font-medium text-white hover:bg-tide-dark disabled:opacity-50";

export function QuickOrderForm({ compact = false, examples = [] }: { compact?: boolean; examples?: string[] }) {
  const ex = examples.length >= 3 ? examples : ["TW-HAR-BLK-W9M8", "TW-HAR-NVY-W10M9", "TW-DUN-SND-W10M9"];
  const [state, action, pending] = useActionState<QuickOrderState | null, FormData>(quickOrder, null);

  return (
    <div className="space-y-4">
      {compact ? (
        <form action={action} className="flex flex-wrap gap-2">
          <label className="sr-only" htmlFor="qo-text">SKU and quantity per line</label>
          <textarea id="qo-text" name="text" rows={3} placeholder={`${ex[0]}, 24\n${ex[2]} 12`} className={`${box} w-full font-mono`} />
          <button className={primary} disabled={pending}>{pending ? "Adding..." : "Add to cart"}</button>
        </form>
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          <form action={action} className="rounded-lg border border-slate-200 bg-white p-4">
            <h2 className="mb-2 text-sm font-semibold">Upload a spreadsheet (CSV)</h2>
            <label className="text-xs text-slate-600" htmlFor="qo-file">Columns: sku, quantity</label>
            <input id="qo-file" name="file" type="file" accept=".csv,.tsv,.txt,text/csv,text/plain" required className="mt-1 block w-full text-sm" />
            <button className={`${primary} mt-3`} disabled={pending}>Upload and add</button>
          </form>
          <form action={action} className="rounded-lg border border-slate-200 bg-white p-4">
            <h2 className="mb-2 text-sm font-semibold">Paste rows</h2>
            <label className="text-xs text-slate-600" htmlFor="qo-paste">One SKU and quantity per line (comma, tab, semicolon or space)</label>
            <textarea id="qo-paste" name="text" rows={6} required placeholder={`${ex[0]}, 24\n${ex[1]}\t36\n${ex[2]} 12`} className={`${box} mt-1 w-full font-mono`} />
            <button className={`${primary} mt-2`} disabled={pending}>Add to cart</button>
          </form>
          <form action={action} className="rounded-lg border border-slate-200 bg-white p-4">
            <h2 className="mb-2 text-sm font-semibold">Enter a SKU</h2>
            <label className="text-xs text-slate-600" htmlFor="qo-sku">SKU</label>
            <input id="qo-sku" name="sku" required placeholder={ex[0]} className={`${box} mt-1 w-full font-mono uppercase`} />
            <label className="mt-2 block text-xs text-slate-600" htmlFor="qo-qty">Quantity</label>
            <input id="qo-qty" name="qty" type="number" min={1} defaultValue={12} className={`${box} mt-1 w-24`} />
            <button className={`${primary} mt-3 block`} disabled={pending}>Add to cart</button>
          </form>
        </div>
      )}

      {state ? (
        <div aria-live="polite" className="space-y-2">
          {state.added.length ? (
            <div className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
              Added {state.added.reduce((n, a) => n + a.quantity, 0)} units in {state.added.length} lines.{" "}
              <Link href="/cart" className="underline">Go to cart</Link>
              {!compact ? (
                <ul className="mt-1 list-inside list-disc text-xs">
                  {state.added.map((a) => <li key={a.sku}><code>{a.sku}</code> x {a.quantity} · {a.name}</li>)}
                </ul>
              ) : null}
            </div>
          ) : null}
          {state.errors.length ? (
            <div role="alert" className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">
              {state.errors.length} {state.errors.length === 1 ? "row was" : "rows were"} not added:
              <ul className="mt-1 list-inside list-disc text-xs">
                {state.errors.map((e, i) => <li key={i}>{e.line ? `Line ${e.line}: ` : ""}<code>{e.text}</code> · {e.message}</li>)}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
