"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";

import type { Facet } from "@/lib/store/catalog";
import { FACET_LABELS, formatMoney } from "@/lib/store/product";

import { MinusIcon, PlusIcon } from "../icons";

/** Collapsible facet groups (reference PLP sidebar). Selection lives in the URL (?f=key:value). */
export function Filters({ facets, hiddenKeys }: { facets: Facet[]; hiddenKeys: string[] }) {
  const path = usePathname();
  const params = useSearchParams();
  const selected = params.getAll("f");
  const visible = facets.filter((f) => !hiddenKeys.includes(f.key) && (f.__typename === "StoreFacetRange" || f.values.length > 0));

  function hrefWith(toggle: string) {
    const next = new URLSearchParams(params.toString());
    const all = next.getAll("f");
    next.delete("f");
    for (const v of all.includes(toggle) ? all.filter((x) => x !== toggle) : [...all, toggle]) next.append("f", v);
    next.delete("page");
    const q = next.toString();
    return q ? `${path}?${q}` : path;
  }

  function clearHref() {
    const next = new URLSearchParams(params.toString());
    next.delete("f");
    next.delete("page");
    const q = next.toString();
    return q ? `${path}?${q}` : path;
  }

  return (
    <aside aria-label="Filters">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-display text-lg text-ink">Filters</h2>
        {selected.length > 0 && (
          <Link href={clearHref()} className="text-xs text-brand hover:underline">
            Clear all
          </Link>
        )}
      </div>
      {visible.map((f, i) => (
        <FacetGroup key={f.key} title={FACET_LABELS[f.key] ?? f.label} defaultOpen={i < 2 || (f.__typename === "StoreFacetBoolean" && f.values.some((v) => v.selected))}>
          {f.__typename === "StoreFacetRange" ? (
            <p className="text-sm text-muted">
              {formatMoney(f.min.absolute)} – {formatMoney(f.max.absolute)}
            </p>
          ) : (
            <ul className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
              {f.values.map((v) => {
                const token = `${f.key}:${v.value}`;
                const on = selected.includes(token) || v.selected;
                return (
                  <li key={v.value}>
                    <Link href={hrefWith(token)} scroll={false} className="flex items-center gap-2.5 text-sm text-body hover:text-brand">
                      <span className={`grid h-4 w-4 place-items-center rounded border ${on ? "border-brand bg-brand text-white" : "border-[#ccc] bg-white"}`}>
                        {on && <span className="text-[10px] leading-none">✓</span>}
                      </span>
                      <span className="flex-1">{v.label}</span>
                      {v.quantity != null && <span className="text-xs text-subtle">{v.quantity}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </FacetGroup>
      ))}
    </aside>
  );
}

function FacetGroup({ title, children, defaultOpen }: { title: string; children: React.ReactNode; defaultOpen: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-t border-line py-3">
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex w-full items-center justify-between py-1 text-sm text-ink">
        {title}
        <span className="grid h-5 w-5 place-items-center rounded-full border border-ink/60">{open ? <MinusIcon size={12} /> : <PlusIcon size={12} />}</span>
      </button>
      {open && <div className="pt-3">{children}</div>}
    </div>
  );
}
