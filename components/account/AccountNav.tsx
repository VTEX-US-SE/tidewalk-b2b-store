"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const SECTIONS: { title: string; items: { href: string; label: string; match?: string }[] }[] = [
  {
    title: "Organization",
    items: [
      { href: "/organization", label: "Organization", match: "/organization" },
      { href: "/organization#members", label: "Users" },
      { href: "/organization#members", label: "Roles" },
      { href: "/organization#units", label: "Cost centers / Units" },
      { href: "/organization#contract", label: "Budgets and contract" },
    ],
  },
  {
    title: "Buying",
    items: [
      { href: "/approvals", label: "Buying policies / Approvals" },
      { href: "/quotes", label: "Quotes" },
      { href: "/orders", label: "Orders" },
      { href: "/lists", label: "Lists" },
      { href: "/cart", label: "Cart" },
      { href: "/quick-order", label: "Quick order" },
    ],
  },
  {
    title: "Sales team",
    items: [
      { href: "/quotas", label: "Quotas" },
      { href: "/assisted", label: "Assisted selling" },
      { href: "/distribution", label: "Distribution centers" },
    ],
  },
];

/** Left navigation of the Buyer Portal "Organization Account" layout. */
export function AccountNav() {
  const path = usePathname();
  return (
    <nav aria-label="Account" className="text-sm">
      {SECTIONS.map((s) => (
        <div key={s.title} className="mb-5">
          <p className="mb-1 px-3 text-xs font-semibold uppercase tracking-wide text-[var(--tw-muted-2,#8E8E8E)]">{s.title}</p>
          <ul>
            {s.items.map((i) => {
              const active = !i.href.includes("#") && (path === i.href || path.startsWith(`${i.match ?? i.href}/`));
              return (
                <li key={i.label}>
                  <Link
                    href={i.href}
                    aria-current={active ? "page" : undefined}
                    className={`block rounded-full px-3 py-1.5 ${active ? "bg-[var(--tw-ink,#1A1A1E)] font-semibold text-white" : "text-[var(--tw-ink,#1A1A1E)] hover:bg-[var(--tw-gray-100,#F4F4F4)]"}`}
                  >
                    {i.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
