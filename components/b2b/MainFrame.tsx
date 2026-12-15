"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Routes drawn edge to edge in the source store's layout; the others keep the padded app frame. */
const FULL_BLEED = [/^\/$/, /^\/catalog(\/|$)/, /^\/products(\/|$)/];

export function MainFrame({ children }: { children: ReactNode }) {
  const path = usePathname() ?? "/";
  const bleed = FULL_BLEED.some((re) => re.test(path));
  return (
    <main id="main" className={bleed ? "w-full flex-1" : "mx-auto w-full max-w-[1440px] flex-1 px-4 py-6"}>
      {children}
    </main>
  );
}
