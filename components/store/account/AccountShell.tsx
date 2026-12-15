import { Suspense, type ReactNode } from "react";

import { AccountNav, NavLinks } from "./AccountNav";

/** Two-column account area: sticky nav + content (reference: My Account). */
export function AccountShell({ children }: { children: ReactNode }) {
  return (
    <div className="container-store grid gap-8 py-8 md:grid-cols-[210px_1fr]">
      <aside className="md:sticky md:top-32 md:h-fit">
        <p className="eyebrow mb-3 hidden text-muted md:block">My account</p>
        <Suspense fallback={<NavLinks />}>
          <AccountNav />
        </Suspense>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
