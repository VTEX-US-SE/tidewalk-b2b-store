"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/organization", label: "My organization" },
  { href: "/orders", label: "Orders" },
  { href: "/approvals", label: "Approvals" },
  { href: "/quotes", label: "Quotes" },
  { href: "/lists", label: "Saved carts" },
  { href: "/quick-order", label: "Quick order" },
  { href: "/cart", label: "Cart" },
];

export function AccountNav() {
  return <NavLinks path={usePathname() ?? ""} />;
}

/** Static version (no active item) used as the Suspense fallback while prerendering. */
export function NavLinks({ path = "" }: { path?: string }) {
  return (
    <nav aria-label="Account" className="flex gap-1 overflow-x-auto md:flex-col">
      {LINKS.map((l) => {
        const on = path === l.href || path.startsWith(`${l.href}/`);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={on ? "page" : undefined}
            className={`whitespace-nowrap rounded-md px-3 py-2 text-sm ${on ? "bg-brand text-white" : "text-ink hover:bg-brand-tint"}`}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
