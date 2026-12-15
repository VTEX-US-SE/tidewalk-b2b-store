import type { ReactNode } from "react";
import { resetDemo } from "@/app/actions";
import { getSession } from "@/lib/session";
import { AccountNav } from "./AccountNav";
import "./account.css";

/**
 * B2B Buyer Portal "Organization Account" layout: a left sidebar with the
 * account sections and a content area (title, description, dense tables,
 * status pills, primary action top-right) for every capability page.
 */
export async function AccountShell({ children }: { children: ReactNode }) {
  const s = await getSession();
  const org = s?.context?.organization.name ?? (s?.user.roles.includes("sales-rep") || s?.user.roles.includes("ops") ? "Tidewalk Footwear" : "");
  return (
    <div className="tw-account mx-auto grid w-full max-w-[1440px] grid-cols-1 gap-6 px-4 py-6 md:grid-cols-[15rem_1fr] md:px-6" style={{ fontFamily: "var(--tw-font, inherit)" }}>
      <aside className="md:sticky md:top-4 md:self-start">
        <details className="md:hidden rounded border border-[var(--tw-gray-300,#D2D2D2)] p-3">
          <summary className="cursor-pointer text-sm font-semibold">Account menu</summary>
          <div className="mt-3"><AccountNav /><ResetDemo /></div>
        </details>
        <div className="hidden md:block">
          {org ? (
            <div className="mb-4 border-b border-[var(--tw-gray-100,#F4F4F4)] px-3 pb-4">
              <p className="text-xs uppercase tracking-wide text-[var(--tw-muted-2,#8E8E8E)]">My account</p>
              <p className="font-bold text-[var(--tw-ink,#1A1A1E)]">{org}</p>
              {s?.context ? <p className="text-xs text-[var(--tw-muted,#6C757D)]">{s.context.unit.name}</p> : null}
            </div>
          ) : null}
          <AccountNav />
          <ResetDemo />
        </div>
      </aside>
      <main id="account-content" className="min-w-0">{children}</main>
    </div>
  );
}

/** Clears everything created during the demo (cart, lists, quotes, new orders, approvals, quota use). */
function ResetDemo() {
  return (
    <form action={resetDemo} className="mt-2 border-t border-[var(--tw-gray-100,#F4F4F4)] px-3 pt-4">
      <button className="tw-btn tw-btn--secondary tw-btn--sm">Reset demo</button>
      <p className="mt-2 text-xs text-[var(--tw-muted,#6C757D)]">Back to the clean start: empty carts, lists, quotes and approvals. Order history stays.</p>
    </form>
  );
}
