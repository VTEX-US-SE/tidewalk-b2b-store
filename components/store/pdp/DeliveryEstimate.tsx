"use client";

import { useState } from "react";

import { gql } from "@/lib/graphql/client";
import { formatCents } from "@/lib/store/product";

import { TruckIcon } from "../icons";

interface Sla {
  name: string | null;
  friendlyName: string | null;
  price: number | null;
  shippingEstimate: string | null;
  deliveryChannel: string | null;
}

const QUERY = /* GraphQL */ `
  query Shipping($items: [IShippingItem!]!, $postalCode: String!, $country: String!) {
    shipping(items: $items, postalCode: $postalCode, country: $country) {
      logisticsInfo { slas { name friendlyName price shippingEstimate deliveryChannel } }
    }
  }
`;

const estimate = (e: string | null) => {
  const m = e?.match(/^(\d+)(bd|d|h)$/);
  if (!m) return e ?? "";
  const n = Number(m[1]);
  return m[2] === "h" ? `${n} hours` : `${n} ${m[2] === "bd" ? "business " : ""}day${n === 1 ? "" : "s"}`;
};

/** Delivery / pickup options for a ZIP (VTEX shipping simulation through FastStore's `shipping`). */
export function DeliveryEstimate({ skuId, seller, quantity }: { skuId: string; seller: string; quantity: number }) {
  const [zip, setZip] = useState("");
  const [slas, setSlas] = useState<Sla[] | null>(null);
  const [state, setState] = useState<"idle" | "busy" | "error">("idle");

  return (
    <div className="rounded-card border border-line p-4">
      <p className="flex items-center gap-2 text-sm font-medium text-ink">
        <TruckIcon size={18} className="text-brand" /> Delivery or pickup
      </p>
      <form
        className="mt-3 flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!/^\d{5}$/.test(zip)) return setState("error");
          setState("busy");
          try {
            const { shipping } = await gql<{ shipping: { logisticsInfo: { slas: Sla[] }[] } | null }>(QUERY, {
              items: [{ id: skuId, quantity: Math.max(1, quantity), seller }],
              postalCode: zip,
              country: "USA",
            });
            setSlas(shipping?.logisticsInfo?.[0]?.slas ?? []);
            setState("idle");
          } catch {
            setState("error");
          }
        }}
      >
        <input
          aria-label="ZIP code"
          inputMode="numeric"
          maxLength={5}
          value={zip}
          onChange={(e) => setZip(e.target.value.replace(/\D/g, ""))}
          placeholder="ZIP code"
          className="h-10 w-32 rounded-md border border-[#ccc] px-3 text-sm focus:border-brand focus:outline-none"
        />
        <button className="h-10 rounded-md border border-brand px-4 text-sm font-medium text-brand hover:bg-brand hover:text-white" disabled={state === "busy"}>
          {state === "busy" ? "Checking…" : "Check"}
        </button>
      </form>
      {state === "error" && <p className="mt-2 text-xs text-danger">Enter a valid 5-digit ZIP code.</p>}
      {slas && (
        <ul className="mt-3 space-y-1.5 text-sm">
          {slas.length === 0 && <li className="text-muted">No delivery options for this ZIP yet. Your sales rep can arrange freight.</li>}
          {slas.map((s, i) => (
            <li key={i} className="flex justify-between gap-3">
              <span className="text-ink">
                {s.friendlyName || s.name} {s.deliveryChannel === "pickup-in-point" && <span className="text-xs text-muted">(pickup)</span>}
              </span>
              <span className="text-muted">
                {estimate(s.shippingEstimate)} · {s.price ? formatCents(s.price) : "Free"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
