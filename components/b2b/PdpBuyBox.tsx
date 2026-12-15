"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/site/Button";
import { SizeSelector, type SizeOption } from "@/components/site/SizeSelector";

type Action = (formData: FormData) => void | Promise<void>;

/**
 * The source's buy box (size boxes + square ADD TO BAG) for one color, in
 * cases: the picked size and case count become a `qty:<skuId>` line for the
 * size-run actions, so the bag, quote and list paths match the matrix.
 */
export function PdpBuyBox({
  productId, sizes, casePack, canBuy, actions, quotaRemaining, sizeChartHref, blockedLabel = "Your role can't order",
}: {
  productId: string;
  /** value = SKU id, label = US size. */
  sizes: SizeOption[];
  casePack: number;
  canBuy: boolean;
  actions: { cart: Action; quote: Action; list: Action };
  quotaRemaining: number | null;
  sizeChartHref: string;
  /** Button text when the shopper can't buy (signed out, view-only role). */
  blockedLabel?: string;
}) {
  const [sku, setSku] = useState("");
  const [cases, setCases] = useState(1);
  const pairs = cases * casePack;
  const overQuota = quotaRemaining !== null && pairs > quotaRemaining;
  const onChange = (e: FormEvent<HTMLFormElement>) => {
    const t = e.target as HTMLInputElement;
    if (t.name === "size") setSku(t.value);
  };

  return (
    <form onChange={onChange} className="space-y-4" data-capability="03">
      <input type="hidden" name="productId" value={productId} />
      {sku ? <input type="hidden" name={`qty:${sku}`} value={pairs} /> : null}
      <SizeSelector
        name="size"
        legend="Choose your size (US)"
        sizes={sizes}
        aside={<a href={sizeChartHref} className="text-[13px] underline">Size chart</a>}
        note={`Sold in cases of ${casePack} pairs per size.`}
        required
      />
      <div className="flex items-center gap-3 text-[14px]">
        <label htmlFor="pdp-cases" className="font-bold">Cases</label>
        <div className="flex items-center rounded-[4px] border border-[var(--tw-gray-300)]">
          <button type="button" aria-label="One case less" onClick={() => setCases((c) => Math.max(1, c - 1))} className="h-10 w-10 text-[18px]">−</button>
          <input id="pdp-cases" type="number" min={1} value={cases} onChange={(e) => setCases(Math.max(1, Math.floor(Number(e.target.value) || 1)))}
            className="h-10 w-14 border-x border-[var(--tw-gray-300)] text-center tabular-nums" />
          <button type="button" aria-label="One case more" onClick={() => setCases((c) => c + 1)} className="h-10 w-10 text-[18px]">+</button>
        </div>
        <span style={{ color: "var(--tw-muted)" }}>= {pairs} pairs</span>
      </div>
      {overQuota ? (
        <p role="alert" className="text-[13px]" style={{ color: "var(--tw-red-dark)" }} data-capability="08">
          {pairs} pairs exceed the {quotaRemaining} left in your rep&apos;s allocation. The order will be blocked.
        </p>
      ) : null}
      <Button type="submit" variant="square" block formAction={actions.cart} disabled={!canBuy || !sku}>
        {canBuy ? "Add to bag" : blockedLabel}
      </Button>
      <div className="grid grid-cols-2 gap-2">
        <Button type="submit" variant="secondary" formAction={actions.quote} disabled={!canBuy || !sku} data-capability="05">Add to quote</Button>
        <Button type="submit" variant="secondary" formAction={actions.list} disabled={!sku} data-capability="04">Save to list</Button>
      </div>
      <input type="hidden" name="listName" value="My order guide" />
    </form>
  );
}
