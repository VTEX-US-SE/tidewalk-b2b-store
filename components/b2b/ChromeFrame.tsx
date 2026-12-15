"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { SiteHeader, type SiteHeaderProps } from "@/components/site/SiteHeader";

/**
 * Header plus account bar. On the home page the header overlays the
 * full-bleed hero (like the source) and the page renders the account bar
 * itself, under the hero; elsewhere the account bar follows the header.
 */
export function ChromeFrame({ header, accountBar }: { header: SiteHeaderProps; accountBar: ReactNode }) {
  const home = (usePathname() ?? "/") === "/";
  return (
    <>
      <SiteHeader {...header} overlay={home} />
      {home ? null : accountBar}
    </>
  );
}
