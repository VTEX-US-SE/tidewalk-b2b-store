"use client";

import { useState, type ReactNode } from "react";

/** Tabbed product grid (reference: NrfProductShowcase "Popular right now"). Panels are server-rendered. */
export function ProductShowcase({ title, tabs }: { title: string; tabs: { label: string; content: ReactNode }[] }) {
  const [active, setActive] = useState(0);
  return (
    <section className="container-store py-14">
      <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-center">
        <h2 className="eyebrow text-sm text-ink md:mr-8">{title}</h2>
        <div role="tablist" className="flex flex-wrap gap-2">
          {tabs.map((t, i) => (
            <button
              key={t.label}
              role="tab"
              aria-selected={i === active}
              onClick={() => setActive(i)}
              className={`eyebrow border px-4 py-2 text-[11px] transition-colors ${i === active ? "border-brand bg-brand text-white" : "border-ink/70 bg-white text-ink hover:border-brand hover:text-brand"}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <div role="tabpanel">{tabs[active]?.content}</div>
    </section>
  );
}
