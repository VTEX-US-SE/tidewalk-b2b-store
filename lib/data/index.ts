import "server-only";
import { createIsAdapter, noCatalogAdapter, storeSite } from "./is-adapter";
import type { DataPort } from "./port";

/**
 * Catalog reads (search, PLP, PDP): the account's public Intelligent Search,
 * on by default with VTEX_ACCOUNT (seglobal4). Every B2B read and write
 * (organization, contract prices, cart, orders, quotes, approvals, quotas, DCs)
 * goes through the BFF (lib/bff, selected by BFF_URL); see lib/b2b.ts.
 */
export function getData(): DataPort {
  const site = storeSite();
  return site ? createIsAdapter(site) : noCatalogAdapter;
}

export function vtexAccountName(): string | null {
  return storeSite()?.account ?? null;
}
