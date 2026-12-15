import Link from "next/link";

import { Logo } from "./Logo";
import { NewsletterForm } from "./NewsletterForm";

const COLUMNS = [
  {
    title: "Shop",
    links: [
      { label: "Women", href: "/women" },
      { label: "Men", href: "/men" },
      { label: "Kids", href: "/kids" },
      { label: "Search catalog", href: "/search" },
    ],
  },
  {
    title: "Buying",
    links: [
      { label: "Quick order", href: "/quick-order" },
      { label: "Quotes", href: "/quotes" },
      { label: "Saved carts", href: "/lists" },
      { label: "Orders", href: "/orders" },
    ],
  },
  {
    title: "Account",
    links: [
      { label: "Sign in", href: "/login" },
      { label: "Become a buyer", href: "/organization-application" },
      { label: "My organization", href: "/organization" },
      { label: "Approvals", href: "/approvals" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="mt-16 bg-brand text-white">
      <div className="container-store grid gap-10 py-12 md:grid-cols-[repeat(3,minmax(0,1fr))_1.4fr]">
        {COLUMNS.map((c) => (
          <div key={c.title}>
            <h2 className="font-display text-base font-semibold">{c.title}</h2>
            <ul className="mt-4 space-y-2.5 text-sm text-brand-pale">
              {c.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="hover:text-white hover:underline">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div>
          <h2 className="font-display text-base font-semibold">Subscribe to our newsletter</h2>
          <p className="mt-3 text-sm text-brand-muted">Season launches, case-pack deals and pre-season booking windows. For buyers only.</p>
          <NewsletterForm />
        </div>
      </div>
      <div className="bg-brand-deep">
        <div className="container-store flex flex-col gap-3 py-4 text-xs text-brand-muted md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-5">
            <Logo tone="light" className="scale-90" />
            <span>Wholesale for supermarkets, grocery chains, neighborhood stores and franchises · USD · Net terms</span>
          </div>
          <span>© {"2026"} Tidewalk Footwear. All rights reserved.</span>
        </div>
      </div>
    </footer>
  );
}
