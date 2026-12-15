import "server-only";
import type {
  ApprovalItem, BffContract, DistributionCenter, OrderSummary, Quota, QuoteSummary, SkuInventory,
} from "@/lib/bff/contract";
import { bffForRequest, getSessionState, type Session, type SessionState } from "@/lib/session";

/**
 * The single seam between the storefront pages and B2B data. Pages read only
 * this view model; every field is null when the BFF is not configured, the
 * shopper is signed out, or that call failed, and the pages show the empty
 * state for it. Nothing here computes business rules: the BFF does.
 */
export type ConnectState = "no-bff" | "signed-out" | "error" | "signed-in";

export interface Viewer {
  state: ConnectState;
  message?: string;
  session: Session | null;
  bff: BffContract | null;
}

export async function viewer(): Promise<Viewer> {
  const st: SessionState = await getSessionState();
  const bff = st.status === "no-bff" ? null : await bffForRequest();
  return {
    state: st.status,
    message: st.status === "error" ? st.message : undefined,
    session: st.status === "signed-in" ? st.session : null,
    bff,
  };
}

async function safe<T>(fn: () => Promise<T>): Promise<T | null> {
  try {
    return await fn();
  } catch {
    return null;
  }
}

export interface DashboardView {
  orders: OrderSummary[] | null;
  quotes: QuoteSummary[] | null;
  approvals: ApprovalItem[] | null;
  quotas: Quota[] | null;
  dcs: DistributionCenter[] | null;
  credit: { limitCents: number | null; paymentTerms: string[] } | null;
}

/** Account dashboard data, each panel independent. */
export async function dashboardView(v: Viewer): Promise<DashboardView> {
  const s = v.session;
  const bff = v.bff;
  if (!s || !bff) return { orders: null, quotes: null, approvals: null, quotas: null, dcs: null, credit: null };
  const [orders, quotes, approvals, quotas, dcs] = await Promise.all([
    safe(() => bff.listOrders({ pageSize: 3 }).then((p) => p.items)),
    safe(() => bff.listQuotes({ pageSize: 10 }).then((p) => p.items.filter((q) => q.status === "Reviewed" || q.status === "Draft"))),
    s.can.approve ? safe(() => bff.listApprovals({ pageSize: 5 }).then((p) => p.items)) : Promise.resolve([] as ApprovalItem[]),
    safe(() => bff.listQuotas()),
    safe(() => bff.listDistributionCenters()),
  ]);
  const c = s.bffContract;
  return {
    orders,
    quotes,
    approvals,
    quotas,
    dcs,
    credit: c ? { limitCents: c.creditLimitCents, paymentTerms: c.paymentTerms } : null,
  };
}

/** Pairs left per product id in the shopper's rep allocation, or null when unknown. */
export function quotaMap(quotas: Quota[] | null): Map<string, Quota> | null {
  return quotas ? new Map(quotas.map((q) => [q.productId, q])) : null;
}

export interface StockView {
  dcs: DistributionCenter[];
  bySku: Map<string, Record<string, number>>;
}

/** Stock per DC for SKUs, from the BFF; null when the BFF can't answer. */
export async function stockView(v: Viewer, skuIds: string[]): Promise<StockView | null> {
  const bff = v.bff;
  if (!v.session || !bff || !skuIds.length) return null;
  const [dcs, inv] = await Promise.all([
    safe(() => bff.listDistributionCenters()),
    safe(() => bff.getInventory(skuIds)),
  ]);
  if (!dcs || !inv) return null;
  return { dcs, bySku: new Map((inv as SkuInventory[]).map((i) => [i.skuId, i.byWarehouse])) };
}

export interface TierRow {
  minQuantity: number;
  unitPriceCents: number;
}

/**
 * The buyer's net price and volume tiers for one SKU, from the BFF price
 * simulation at each tier breakpoint. Null when signed out or unavailable.
 */
export async function tierView(v: Viewer, skuId: string, breakpoints = [1, 12, 48, 144, 600]): Promise<TierRow[] | null> {
  const bff = v.bff;
  if (!v.session || !bff || !skuId) return null;
  const sims = await Promise.all(breakpoints.map((q) => safe(() => bff.getPriceForSkus([{ skuId, quantity: q }]))));
  const rows: TierRow[] = [];
  for (const sim of sims) {
    const it = sim?.items[0];
    if (!it || !it.unitPriceCents) continue;
    if (!rows.some((r) => r.minQuantity === it.tierMinQuantity)) rows.push({ minQuantity: it.tierMinQuantity || it.quantity, unitPriceCents: it.unitPriceCents });
  }
  return rows.length ? rows.sort((a, b) => a.minQuantity - b.minQuantity) : null;
}
