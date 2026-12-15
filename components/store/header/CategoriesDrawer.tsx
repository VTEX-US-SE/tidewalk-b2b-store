"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import type { CategoryNode } from "@/lib/store/public";

import { ChevronRight, CloseIcon, MenuIcon } from "../icons";

/** "All Products" slide-over with the category tree (reference: CategoriesNavbarSlider). */
export function CategoriesDrawer({ categories, extraLinks }: { categories: CategoryNode[]; extraLinks: { label: string; href: string }[] }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  const current = categories[active];
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-full items-center gap-6 bg-brand-deep px-4 text-sm font-medium text-white hover:bg-brand-dark md:min-w-[200px] md:justify-between"
      >
        All Products
        <MenuIcon size={18} />
      </button>
      {open && (
        <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label="Product categories">
          <button aria-label="Close categories" className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-full max-w-[720px] bg-white shadow-xl">
            <div className="flex w-[260px] shrink-0 flex-col border-r border-line">
              <div className="flex items-center justify-between bg-brand px-4 py-4 text-white">
                <span className="font-display text-lg">Product Categories</span>
                <button onClick={() => setOpen(false)} aria-label="Close" className="md:hidden">
                  <CloseIcon />
                </button>
              </div>
              <nav className="flex-1 overflow-y-auto py-2">
                {categories.map((c, i) => (
                  <button
                    key={c.id}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => setActive(i)}
                    className={`flex w-full items-center justify-between px-4 py-3 text-left text-sm ${i === active ? "bg-brand-tint font-semibold text-brand" : "text-ink hover:bg-panel"}`}
                  >
                    {c.name}
                    <ChevronRight size={16} />
                  </button>
                ))}
                <div className="mt-2 border-t border-line pt-2">
                  {extraLinks.map((l) => (
                    <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="block px-4 py-2.5 text-sm text-ink hover:bg-panel">
                      {l.label}
                    </Link>
                  ))}
                </div>
              </nav>
            </div>
            <div className="hidden flex-1 overflow-y-auto p-6 md:block">
              <div className="mb-5 flex items-center justify-between">
                {current && (
                  <Link href={current.slug} onClick={() => setOpen(false)} className="font-display text-2xl text-brand hover:underline">
                    Shop all {current.name}
                  </Link>
                )}
                <button onClick={() => setOpen(false)} aria-label="Close" className="rounded-md p-1 hover:bg-panel">
                  <CloseIcon />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-6">
                {current?.children.map((c) => (
                  <div key={c.id}>
                    <Link href={c.slug} onClick={() => setOpen(false)} className="eyebrow text-ink hover:text-brand">
                      {c.name}
                    </Link>
                    <ul className="mt-3 space-y-2">
                      {c.children.map((g) => (
                        <li key={g.id}>
                          <Link href={g.slug} onClick={() => setOpen(false)} className="text-sm text-muted hover:text-brand">
                            {g.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
