import "server-only";
import type { CatalogQuery } from "./data/port";
import { IS_PRICE_KEY } from "./data/is-mapping";
import type { DistributionCenter, Order, OrgUnit, User } from "./domain/types";
import type { BuyerContext } from "./session";

/**
 * Display helpers for the catalog pages. Every business rule (contract scope,
 * prices and tiers, approvals, quotas, DC routing) is the BFF's; these helpers
 * no longer compute any of it locally.
 */

/** Catalog query for the shopper: Intelligent Search prices; contract scope is applied by the BFF. */
export function catalogQuery(ctx: BuyerContext | null, extra: Partial<CatalogQuery> = {}): CatalogQuery {
  return {
    collections: ctx?.contract.collections ?? [],
    tradePolicy: ctx?.contract.tradePolicy ?? "1",
    priceListId: IS_PRICE_KEY,
    ...extra,
  };
}

type DcKey = "east" | "west";

const UNKNOWN_DC: DistributionCenter = { id: "", name: "Distribution center (from the BFF)", city: "", state: "", serves: "East" };

/** @deprecated The serving DC comes from the BFF (listDistributionCenters + the unit's address). */
export function deliveryView(unit: OrgUnit | null) {
  void unit;
  const home: DcKey = "east";
  return { home, homeDc: UNKNOWN_DC, eta: (dc: DcKey) => (dc === home ? "" : "") };
}

/** @deprecated Quotas come from the BFF (listQuotas). Always null. */
export function quotaFor(repId: string, productId: string): { allocated: number; used: number; remaining: number } | null {
  void repId;
  void productId;
  return null;
}

/** @deprecated The account's rep comes from the BFF. Always null. */
export function repForOrganization(orgId: string): User | null {
  void orgId;
  return null;
}

/** @deprecated Credit comes from the BFF (contract / budgets). Always 0. */
export function openBalance(orgId: string): number {
  void orgId;
  return 0;
}

/** @deprecated Orders come from the BFF (listOrders). Always []. */
export function visibleOrders(session: unknown): Order[] {
  void session;
  return [];
}

/** @deprecated The DC comes from the BFF. Always null. */
export function dcForUnit(unit: OrgUnit): { dc: DistributionCenter; region: "East" | "West" } | null {
  void unit;
  return null;
}
