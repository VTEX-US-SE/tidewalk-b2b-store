import "server-only";
import { accountHost, vtexGet, type VtexConfig } from "./http";

// Orders API (OMS)
// List orders: GET /api/oms/pvt/orders
//   https://developers.vtex.com/docs/api-reference/orders-api#get-/api/oms/pvt/orders
// Get order:   GET /api/oms/pvt/orders/{orderId}
//   https://developers.vtex.com/docs/api-reference/orders-api#get-/api/oms/pvt/orders/-orderId-
// Tracking number/URL and invoices live in packageAttachment.packages (set by the invoice notification).
//   https://developers.vtex.com/docs/guides/orders-overview

export interface OmsOrderSummary {
  orderId: string;
  creationDate: string;
  clientName: string;
  totalValue: number;
  status: string;
  statusDescription: string;
}

export interface OmsPackage {
  invoiceNumber: string;
  invoiceValue: number;
  issuanceDate: string;
  invoiceUrl: string | null;
  courier: string | null;
  trackingNumber: string | null;
  trackingUrl: string | null;
}

export interface OmsOrder {
  orderId: string;
  creationDate: string;
  status: string;
  value: number;
  items: { id: string; productId: string; name: string; quantity: number; price: number; listPrice: number }[];
  packageAttachment?: { packages: OmsPackage[] };
  clientProfileData?: { email: string; corporateName?: string | null };
}

export async function listOrders(cfg: VtexConfig, opts: { q?: string; perPage?: number } = {}) {
  const params = new URLSearchParams({ per_page: String(opts.perPage ?? 15), page: "1", orderBy: "creationDate,desc" });
  if (opts.q) params.set("q", opts.q);
  return vtexGet<{ list: OmsOrderSummary[] }>(cfg, `${accountHost(cfg)}/api/oms/pvt/orders?${params}`);
}

export async function getOrder(cfg: VtexConfig, orderId: string) {
  return vtexGet<OmsOrder>(cfg, `${accountHost(cfg)}/api/oms/pvt/orders/${encodeURIComponent(orderId)}`);
}
