"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { gql, GraphQLRequestError } from "@/lib/graphql/client";
import { CART_ADD_MUTATION, CREATE_QUOTE_MUTATION, CREATE_SAVED_CART_MUTATION } from "@/lib/graphql/operations";
import { formatCents, formatMoney } from "@/lib/store/product";

import { QuantityStepper } from "../AddToCart";
import { btn } from "../ui";

export interface MatrixSku {
  skuId: string;
  name: string;
  refId: string | null;
  variations: { name: string; value: string }[];
  /** Decimal units. */
  price: number;
  stock: number;
  seller: string;
  casePack: number;
  /** Contract volume tiers (cents) for this SKU, if any. */
  tiers: { minQuantity: number; unitPriceCents: number }[];
}

function unitFor(sku: MatrixSku, qty: number) {
  const tier = [...sku.tiers].reverse().find((t) => qty >= t.minQuantity);
  return tier ? tier.unitPriceCents / 100 : sku.price;
}

/**
 * Size-run order grid (reference: CustomSKUMatrix "Choose from options"): one row per SKU,
 * quantity per row, add everything to cart / a saved cart / a quote in one go.
 */
export function SkuMatrix({ skus, productName, defaultSkuId }: { skus: MatrixSku[]; productName: string; defaultSkuId: string }) {
  const router = useRouter();
  const [qty, setQty] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const columns = useMemo(() => [...new Set(skus.flatMap((s) => s.variations.map((v) => v.name)))], [skus]);

  const lines = skus.filter((s) => (qty[s.skuId] ?? 0) > 0).map((s) => ({ s, q: qty[s.skuId] }));
  const units = lines.reduce((n, l) => n + l.q, 0);
  const total = lines.reduce((n, l) => n + unitFor(l.s, l.q) * l.q, 0);

  async function run(kind: "cart" | "list" | "quote") {
    if (!lines.length) return setMsg({ ok: false, text: "Set a quantity on at least one size." });
    setBusy(kind);
    setMsg(null);
    try {
      if (kind === "cart") {
        await gql(CART_ADD_MUTATION, { items: lines.map((l) => ({ skuId: l.s.skuId, quantity: l.q, seller: l.s.seller })) });
        setMsg({ ok: true, text: `${units} units added to your cart.` });
      } else if (kind === "list") {
        const name = window.prompt("Name for the saved cart", productName.slice(0, 60));
        if (!name) return setBusy(null);
        await gql(CREATE_SAVED_CART_MUTATION, {
          name,
          visibility: "private",
          fromCurrentCart: false,
          items: lines.map((l) => ({ skuId: l.s.skuId, quantity: l.q, seller: l.s.seller, name: l.s.name })),
        });
        setMsg({ ok: true, text: `Saved as "${name}".` });
      } else {
        const { createQuote } = await gql<{ createQuote: { id: string } }>(CREATE_QUOTE_MUTATION, {
          label: `${productName} – ${units} units`.slice(0, 120),
          items: lines.map((l) => ({ skuId: l.s.skuId, quantity: l.q, seller: l.s.seller })),
        });
        router.push(`/quotes/${createQuote.id}`);
        return;
      }
      setQty({});
      router.refresh();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof GraphQLRequestError ? err.message : "Something went wrong." });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      <div className="overflow-x-auto rounded-card border border-line">
        <table className="data">
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c}>{c}</th>
              ))}
              <th>Item ID</th>
              <th>Unit price</th>
              <th>Stock</th>
              <th className="text-right">Quantity</th>
            </tr>
          </thead>
          <tbody>
            {skus.map((s) => {
              const q = qty[s.skuId] ?? 0;
              return (
                <tr key={s.skuId} className={s.skuId === defaultSkuId ? "bg-brand-tint/40" : undefined}>
                  {columns.map((c) => (
                    <td key={c} className="whitespace-nowrap font-medium text-ink">
                      {s.variations.find((v) => v.name === c)?.value ?? "—"}
                    </td>
                  ))}
                  <td className="text-muted">{s.refId ?? s.skuId}</td>
                  <td className="whitespace-nowrap">
                    {s.price > 0 ? formatMoney(unitFor(s, Math.max(q, 1))) : "—"}
                    {q > 0 && unitFor(s, q) < s.price && <span className="ml-1 text-xs text-success">volume price</span>}
                  </td>
                  <td className={s.stock > 0 ? "text-success" : "text-danger"}>{s.stock > 0 ? (s.stock >= 100 ? "100+" : s.stock) : "Out"}</td>
                  <td className="text-right">
                    <QuantityStepper
                      label={`${s.variations.map((v) => v.value).join(" ")} quantity`}
                      value={q}
                      step={s.casePack}
                      onChange={(n) => setQty((m) => ({ ...m, [s.skuId]: Math.min(n, 100000) }))}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex flex-col gap-3 rounded-card bg-panel p-4 md:flex-row md:items-center md:justify-between">
        <p className="text-sm text-muted">
          <span className="font-semibold text-ink">{units}</span> units selected
          {units > 0 && (
            <>
              {" "}
              · Estimated <span className="font-semibold text-ink">{formatCents(Math.round(total * 100))}</span>
            </>
          )}
        </p>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => run("quote")} disabled={!!busy} className={btn.secondary}>
            {busy === "quote" ? "Creating…" : "Request quote"}
          </button>
          <button onClick={() => run("list")} disabled={!!busy} className={btn.secondary}>
            {busy === "list" ? "Saving…" : "Save to list"}
          </button>
          <button onClick={() => run("cart")} disabled={!!busy} className={btn.primary}>
            {busy === "cart" ? "Adding…" : "Add to cart"}
          </button>
        </div>
      </div>
      {msg && (
        <p role="status" className={`mt-2 text-sm ${msg.ok ? "text-success" : "text-danger"}`}>
          {msg.text}
        </p>
      )}
    </div>
  );
}
