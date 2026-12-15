"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { gql, GraphQLRequestError } from "@/lib/graphql/client";
import { CART_ADD_MUTATION } from "@/lib/graphql/operations";

import { MinusIcon, PlusIcon } from "./icons";

/** Quantity stepper (pill, reference style). Steps by the SKU's case pack. */
export function QuantityStepper({
  value,
  onChange,
  step = 1,
  min = 0,
  label = "Quantity",
}: {
  value: number;
  onChange: (n: number) => void;
  step?: number;
  min?: number;
  label?: string;
}) {
  return (
    <div className="inline-flex h-10 items-center rounded-full border border-[#ccc] bg-white">
      <button type="button" aria-label={`Decrease ${label}`} onClick={() => onChange(Math.max(min, value - step))} className="grid h-10 w-9 place-items-center text-ink hover:text-brand disabled:opacity-40" disabled={value <= min}>
        <MinusIcon size={16} />
      </button>
      <input
        aria-label={label}
        inputMode="numeric"
        value={value}
        onChange={(e) => {
          const n = Number(e.target.value.replace(/\D/g, "")) || 0;
          onChange(n);
        }}
        onBlur={() => onChange(Math.max(min, Math.ceil(value / step) * step))}
        className="w-12 bg-transparent text-center text-sm font-medium text-ink focus:outline-none"
      />
      <button type="button" aria-label={`Increase ${label}`} onClick={() => onChange(value + step)} className="grid h-10 w-9 place-items-center text-ink hover:text-brand">
        <PlusIcon size={16} />
      </button>
    </div>
  );
}

export function LoginForPrice({ next, className = "", full = false }: { next: string; className?: string; full?: boolean }) {
  return (
    <Link
      href={`/login?next=${encodeURIComponent(next)}`}
      className={`inline-flex items-center justify-center rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-hover ${full ? "w-full" : ""} ${className}`}
    >
      Login for Price
    </Link>
  );
}

export function AddToCart({
  skuId,
  seller = "1",
  casePack = 1,
  disabled = false,
  compact = false,
}: {
  skuId: string;
  seller?: string;
  casePack?: number;
  disabled?: boolean;
  compact?: boolean;
}) {
  const router = useRouter();
  const [qty, setQty] = useState(casePack);
  const [state, setState] = useState<{ busy: boolean; msg: string | null; ok: boolean }>({ busy: false, msg: null, ok: true });

  async function add() {
    if (qty < 1) return;
    setState({ busy: true, msg: null, ok: true });
    try {
      await gql(CART_ADD_MUTATION, { items: [{ skuId, quantity: qty, seller }] });
      setState({ busy: false, msg: `Added ${qty} to cart`, ok: true });
      router.refresh();
    } catch (err) {
      setState({ busy: false, msg: err instanceof GraphQLRequestError ? err.message : "Could not add to cart", ok: false });
    }
  }

  return (
    <div className={`flex flex-col gap-1.5 ${compact ? "items-end" : ""}`}>
      <div className="flex items-center gap-2">
        <QuantityStepper value={qty} onChange={setQty} step={casePack} min={casePack > 1 ? casePack : 1} />
        <button type="button" onClick={add} disabled={disabled || state.busy} className="h-10 rounded-lg bg-brand px-4 text-sm font-medium text-white hover:bg-brand-hover disabled:bg-line disabled:text-subtle">
          {disabled ? "Out of stock" : state.busy ? "Adding…" : "Add to cart"}
        </button>
      </div>
      {casePack > 1 && <span className="text-xs text-muted">Sold in cases of {casePack}</span>}
      {state.msg && (
        <span role="status" className={`text-xs ${state.ok ? "text-success" : "text-danger"}`}>
          {state.msg}
        </span>
      )}
    </div>
  );
}
