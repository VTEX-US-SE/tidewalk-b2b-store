"use client";

import { useMemo, useState } from "react";
import { formatUsd, unitPriceFor } from "@/lib/domain/pricing";
import type { PriceTier, Sku } from "@/lib/domain/types";

type Action = (formData: FormData) => void | Promise<void>;

/**
 * Size-run matrix (colors x US sizes) with quantity inputs, quick fill by
 * case pack, and a live tier price preview. Submits to server actions.
 */
export function SizeMatrix({
  productId, skus, tiers, casePack, inCart, homeDc, quotaRemaining, actions, canBuy,
}: {
  productId: string;
  skus: Sku[];
  tiers: PriceTier[];
  casePack: number;
  inCart: number;
  homeDc: "east" | "west";
  quotaRemaining: number | null;
  actions: { cart: Action; quote: Action; list: Action };
  canBuy: boolean;
}) {
  const colors = useMemo(() => [...new Set(skus.map((s) => s.color || "Default"))], [skus]);
  const sizes = useMemo(() => [...new Set(skus.map((s) => s.size))], [skus]);
  const [qty, setQty] = useState<Record<string, number>>({});
  const total = Object.values(qty).reduce((n, v) => n + (v || 0), 0);
  const styleQty = total + inCart;
  const unit = tiers.length ? unitPriceFor(tiers, Math.max(1, styleQty)) : 0;
  const overQuota = quotaRemaining !== null && styleQty > quotaRemaining;
  const notCase = Object.values(qty).some((v) => v > 0 && v % casePack !== 0);

  const skuAt = (color: string, size: string) => skus.find((s) => (s.color || "Default") === color && s.size === size);
  const fillRow = (color: string, cases: number) =>
    setQty((q) => {
      const next = { ...q };
      for (const size of sizes) {
        const s = skuAt(color, size);
        if (s) next[s.id] = cases * casePack;
      }
      return next;
    });

  return (
    <form className="space-y-3">
      <input type="hidden" name="productId" value={productId} />
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="dense w-full text-sm">
          <caption className="sr-only">Quantities by color and US size</caption>
          <thead>
            <tr>
              <th scope="col">Color</th>
              {sizes.map((size) => <th key={size} scope="col" className="min-w-[6.5rem] whitespace-normal">{size}</th>)}
              <th scope="col">Quick fill</th>
            </tr>
          </thead>
          <tbody>
            {colors.map((color) => (
              <tr key={color}>
                <th scope="row" className="font-medium">{color}</th>
                {sizes.map((size) => {
                  const s = skuAt(color, size);
                  if (!s) return <td key={size} className="text-slate-300">n/a</td>;
                  const local = s.stock[homeDc];
                  return (
                    <td key={size}>
                      <label className="sr-only" htmlFor={`q-${s.id}`}>{color}, {size}, quantity</label>
                      <input
                        id={`q-${s.id}`}
                        name={`qty:${s.id}`}
                        type="number"
                        min={0}
                        step={casePack}
                        inputMode="numeric"
                        value={qty[s.id] || ""}
                        onChange={(e) => setQty((q) => ({ ...q, [s.id]: Math.max(0, Math.floor(Number(e.target.value) || 0)) }))}
                        className="w-20 rounded border border-slate-300 px-1.5 py-1 text-right tabular-nums"
                      />
                      <div className={`mt-0.5 text-[11px] ${local > 0 ? "text-slate-500" : "text-red-600"}`} title="Units at your DC / other DC">
                        {local} here · {s.stock[homeDc === "east" ? "west" : "east"]} other
                      </div>
                    </td>
                  );
                })}
                <td className="whitespace-nowrap">
                  <button type="button" onClick={() => fillRow(color, 1)} className="mr-1 rounded border border-slate-300 px-1.5 py-0.5 text-xs hover:bg-slate-50">1 case each</button>
                  <button type="button" onClick={() => fillRow(color, 0)} className="rounded border border-slate-300 px-1.5 py-0.5 text-xs hover:bg-slate-50">Clear</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-sand px-4 py-3 text-sm" aria-live="polite">
        <div>
          <strong className="tabular-nums">{total}</strong> units selected
          {inCart ? <> (+{inCart} already in cart)</> : null} · unit price at {styleQty} pairs:{" "}
          <strong>{formatUsd(unit)}</strong> · line total <strong>{formatUsd(unit * total)}</strong>
          {notCase ? <p className="text-amber-800">Some sizes are not in multiples of the case pack ({casePack}).</p> : null}
          {overQuota ? <p className="text-red-700">Exceeds the remaining new-product allocation ({quotaRemaining} pairs). It will be blocked.</p> : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button formAction={actions.cart} disabled={!canBuy || total === 0} className="rounded-md bg-tide px-3 py-1.5 font-medium text-white hover:bg-tide-dark disabled:opacity-50">
            Add to cart
          </button>
          <button formAction={actions.quote} disabled={!canBuy || total === 0} className="rounded-md border border-slate-300 bg-white px-3 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-50">
            Add to quote
          </button>
          <label className="sr-only" htmlFor="listName">Saved list name</label>
          <input id="listName" name="listName" placeholder="My order guide" className="w-36 rounded-md border border-slate-300 px-2 py-1.5" />
          <button formAction={actions.list} disabled={total === 0} className="rounded-md border border-slate-300 bg-white px-3 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-50">
            Add to list
          </button>
        </div>
      </div>
    </form>
  );
}
