import "server-only";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

/** Files written by the catalog session (not edited by this app). */
export const CATALOG_DIR = path.join(process.cwd(), "catalog");
export const DUMP_DIR = path.join(CATALOG_DIR, "accounthandler-dump");
export const IMAGES_DIR = path.join(DUMP_DIR, "content", "images");

export function readJson<T>(file: string): T | null {
  try {
    return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as T) : null;
  } catch {
    return null;
  }
}

export interface B2bSeed {
  profiles: { id: string; name: string; priceTableId: string; paymentTermIds: string[]; discountLimitPercent: number; categoryIds: number[] }[];
  organizations: {
    id: string; name: string; profile: string; region: "East" | "West"; salesRepId: string; creditLimitUSD: number;
    priceTableId: string; paymentTermIds: string[]; discountLimitPercent: number;
    catalogScope: { categoryIds: number[] };
    units: { id: string; name: string; type: string; address: { street: string; city: string; state: string; postalCode: string }; distributionCenter: string }[];
  }[];
  costCenters: { id: string; organizationId: string; unitId: string; name: string; budgetUSD: number }[];
  users: { id: string; name: string; email: string; organizationId: string | null; costCenterId?: string; role: string; territory?: string; assignedOrganizations?: string[] }[];
  priceTables: { id: string; name: string; rule: { type: string; percent: number }; overrides?: { productRefId: string; fixedPriceUSD: number }[] }[];
  paymentTerms: { id: string; name: string; type: string; days: number }[];
  volumeTiers: { minQuantity: number; percentOff: number; label: string }[];
  approvalRules: { id: string; name: string; condition: string }[];
  newProductQuotas: { newProducts: { productRefId: string; name: string }[]; allocations: { salesRepId: string; pairsPerRep: number; minPerOrganization: number }[] };
  distributionCenters: { id: string; name: string; zipRange: [string, string]; serves: "East" | "West" }[];
  quotes: { id: string; organizationId: string; costCenterId: string; createdBy: string; status: string; requestedDiscountPercent: number; items: { skuRefId: string; quantity: number }[] }[];
  savedCarts: { id: string; name: string; organizationId: string; costCenterId: string; ownerId: string; items: { skuRefId: string; quantity: number }[] }[];
  orderTracking?: { carrierTrackingUrlTemplate?: string };
}

let seedCache: B2bSeed | null | undefined;

export function b2bSeed(): B2bSeed | null {
  if (seedCache === undefined) seedCache = readJson<B2bSeed>(path.join(CATALOG_DIR, "b2b-seed.json"));
  return seedCache;
}
