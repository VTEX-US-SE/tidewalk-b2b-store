import "server-only";

import { vtexFetch, type VtexAuth } from "../fetch";

// Client for the B2B Buyer Portal storefront BFF:
//   https://{account}.myvtex.com/_v/store-front/...
// This is the same backend `@vtex/faststore-plugin-buyer-portal` calls; routes and
// payload shapes are taken from the plugin's `features/*/clients` and `types`.
// Every call runs as the shopper (auth cookie forwarded), so the BFF enforces the
// user's storefront roles. Do not call these with the app key.

type Shopper = Extract<VtexAuth, { kind: "shopper" }>;

const enc = encodeURIComponent;

function bp<T>(auth: Shopper, path: string, init: { method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; body?: unknown; query?: Record<string, string | number | undefined> } = {}) {
  return vtexFetch<T>({ base: "buyerPortal", path, auth, ...init });
}

// ---------- Types (from the plugin) ----------

export interface BpContract {
  id: string;
  name: string | null;
  email: string;
  isActive: boolean;
  isDefault?: boolean;
  isAttached?: boolean;
  creationDate: string;
  salesRepresentative?: string;
  imageUrl?: string;
  corporateName?: string | null;
  tradeName?: string | null;
  corporateDocument?: string | null;
  documentType?: string | null;
  localeDefault?: string | null;
}

export interface BpOrgUnitBasic {
  id: string;
  name: string;
  contractMode?: "Single" | "Multiple";
  customerGroup?: { customerIds: string[] };
  path?: { names: string; ids: string };
}

export interface BpOrgUnitChild {
  id: string;
  name: string;
  isActive?: boolean;
  totalChildrenQuantity?: number;
  childrenIds?: string[];
  path?: { ids: string; names: string };
}

export interface BpOrgUnitSummary {
  id: string;
  name: string;
  isActive: boolean;
  breadCrumb?: unknown;
  contracts: BpContract[];
  addresses?: BpAddress[];
  users?: { userId: string; login: string }[];
  children?: BpOrgUnitChild[];
}

export interface BpUserUnit {
  orgUnit: {
    id: string;
    name: string;
    createdAt?: string;
    updatedAt?: string;
    path?: { ids: string; names: string };
    customerGroup?: { customerIds: string[] };
  };
}

export interface BpUser {
  userId: string;
  name: string;
  email: string;
  phone?: string;
  role: string[];
  orgUnit: string;
  userName?: string;
  login?: string;
  transactionalEmail?: string;
}

export interface BpUsersPage {
  users: BpUser[];
  total: number;
}

export interface BpRole {
  roleName: string;
  roleId: number;
  isCustom?: boolean;
}

export interface BpAddress {
  id: string;
  name: string;
  types: string[];
  isActive: boolean;
  isDefault: boolean;
  streetAddress: string;
  streetAddress2?: string;
  streetNumber?: string;
  unit?: string;
  neighborhood?: string;
  city: string;
  state: string;
  zip: string;
  country: string;
  geoCoordinates?: string;
}

export interface BpPage<T> {
  data: T;
  total: number;
}

export interface BpBudgetAllocation {
  id: string;
  name: string;
  type: string;
  contract: string;
}

export interface BpBudget {
  id: string;
  name: string;
  description: string;
  startDate: string;
  endDate?: string;
  expirationDate?: string;
  amount: string | number;
  totalUtilized: number;
  remaining: number;
  autoResetOnPeriodEnd: boolean;
  allocations?: BpBudgetAllocation[];
}

export interface BpBuyingPolicy {
  id: string;
  name: string;
  description: string;
  criteria: string;
  action: { type: string; label: string; levels?: { id: string; name?: string }[] };
}

export interface BpAccountingField {
  id: string;
  enabled: boolean;
  level: "order" | "item";
  name: string;
  required: boolean;
  type?: string;
  valueCount?: number;
}

export interface BpAccountingValue {
  id: string;
  customFieldId: string;
  value: string;
  contractId: string;
  isDefault: boolean;
  isAllocation: boolean;
  description?: string;
}

// ---------- Org units ----------

export const orgUnits = {
  /** The org unit a user belongs to (bootstrap of every Buyer Portal page). */
  byUser: (auth: Shopper, userId: string) => bp<BpUserUnit>(auth, `users/${enc(userId)}/units`),
  get: (auth: Shopper, orgUnitId: string) => bp<BpOrgUnitBasic>(auth, `units/${enc(orgUnitId)}`),
  summary: (auth: Shopper, orgUnitId: string) => bp<BpOrgUnitSummary>(auth, `units/${enc(orgUnitId)}/summary`),
  children: (auth: Shopper, orgUnitId: string) =>
    bp<{ orgUnit: BpOrgUnitChild[] } | BpOrgUnitChild[]>(auth, `units/${enc(orgUnitId)}/children`),
  searchByContract: (auth: Shopper, contractId: string, name = "") =>
    bp<unknown>(auth, `customers/${enc(contractId)}/units`, { query: { name } }),
  create: (auth: Shopper, input: { name: string; parentId?: string | null; customerId: string[] }) => {
    const { parentId, ...rest } = input;
    return bp<{ id: string; name: string; parentId: string; isActive: boolean; customerIds: string[] }>(auth, "units", {
      method: "POST",
      body: { ...rest, ...(parentId ? { parentId } : {}) },
    });
  },
  rename: (auth: Shopper, orgUnitId: string, name: string) =>
    bp<null>(auth, `units/${enc(orgUnitId)}`, { method: "PATCH", body: { name } }),
  remove: (auth: Shopper, orgUnitId: string) => bp<null>(auth, `units/${enc(orgUnitId)}`, { method: "DELETE" }),
};

// ---------- Contracts ----------

export const contracts = {
  list: (auth: Shopper, orgUnitId: string) => bp<BpContract[]>(auth, `units/${enc(orgUnitId)}/contracts`),
  attached: (auth: Shopper, orgUnitId: string) => bp<BpContract[]>(auth, `units/${enc(orgUnitId)}/contracts/attached`),
  available: (auth: Shopper, orgUnitId: string) => bp<BpContract[]>(auth, `units/${enc(orgUnitId)}/contracts/available`),
  get: (auth: Shopper, orgUnitId: string, contractId: string) =>
    bp<BpContract>(auth, `units/${enc(orgUnitId)}/contracts/${enc(contractId)}`),
};

// ---------- Users & roles ----------

export const users = {
  list: (auth: Shopper, orgUnitId: string, opts: { search?: string; page?: number } = {}) =>
    bp<BpUsersPage>(auth, `units/${enc(orgUnitId)}/users`, { query: { search: opts.search, page: opts.page } }),
  get: (auth: Shopper, orgUnitId: string, userId: string) =>
    bp<BpUser>(auth, `units/${enc(orgUnitId)}/users/${enc(userId)}`),
  create: (
    auth: Shopper,
    orgUnitId: string,
    input: { name: string; email: string; phone?: string; roles: string[] },
  ) => bp<{ userId?: string; id?: string }>(auth, `units/${enc(orgUnitId)}/users`, { method: "POST", body: input }),
  update: (auth: Shopper, orgUnitId: string, userId: string, input: { name?: string; email?: string; phone?: string }) =>
    bp<null>(auth, `units/${enc(orgUnitId)}/users/${enc(userId)}`, { method: "PATCH", body: input }),
  remove: (auth: Shopper, orgUnitId: string, userId: string) =>
    bp<null>(auth, `units/${enc(orgUnitId)}/users/${enc(userId)}`, { method: "DELETE" }),
};

export const roles = {
  list: (auth: Shopper, contractId: string, orgUnitId: string) =>
    bp<BpRole[]>(auth, `customers/${enc(contractId)}/units/${enc(orgUnitId)}/roles`),
  setUserRoles: (
    auth: Shopper,
    contractId: string,
    orgUnitId: string,
    input: { userId: string; roles: { roleName: string; isActive: boolean }[] },
  ) => bp<null>(auth, `customers/${enc(contractId)}/units/${enc(orgUnitId)}/users/roles`, { method: "POST", body: input }),
};

// ---------- Addresses ----------

export const addresses = {
  list: (auth: Shopper, orgUnitId: string, contractId: string, name = "") =>
    bp<BpPage<BpAddress[]> | BpAddress[]>(auth, `units/${enc(orgUnitId)}/customers/${enc(contractId)}/addresses`, {
      query: { name },
    }),
  get: (auth: Shopper, orgUnitId: string, contractId: string, addressId: string) =>
    bp<BpAddress>(auth, `units/${enc(orgUnitId)}/customers/${enc(contractId)}/addresses/${enc(addressId)}`),
};

// ---------- Budgets ----------

export const budgets = {
  list: (auth: Shopper, contractId: string, orgUnitId: string, page = 1) =>
    bp<BpPage<BpBudget[]> | BpBudget[]>(auth, `customers/${enc(contractId)}/units/${enc(orgUnitId)}/budgets`, {
      query: { page },
    }),
  get: (auth: Shopper, contractId: string, orgUnitId: string, budgetId: string) =>
    bp<BpBudget>(auth, `customers/${enc(contractId)}/units/${enc(orgUnitId)}/budgets/${enc(budgetId)}`),
};

// ---------- Buying policies ----------

export const buyingPolicies = {
  list: (auth: Shopper, contractId: string, orgUnitId: string) =>
    bp<BpPage<BpBuyingPolicy[]> | BpBuyingPolicy[]>(
      auth,
      `customers/${enc(contractId)}/units/${enc(orgUnitId)}/buying-policies`,
    ),
  get: (auth: Shopper, contractId: string, orgUnitId: string, policyId: string) =>
    bp<BpBuyingPolicy>(auth, `customers/${enc(contractId)}/units/${enc(orgUnitId)}/buying-policies/${enc(policyId)}`),
};

// ---------- Accounting fields (custom fields) ----------

export const accountingFields = {
  list: (auth: Shopper, contractId: string, orgUnitId: string) =>
    bp<BpAccountingField[]>(auth, `customers/${enc(contractId)}/units/${enc(orgUnitId)}/custom-fields`),
  values: (auth: Shopper, contractId: string, orgUnitId: string, fieldId: string) =>
    bp<BpPage<BpAccountingValue[]> | BpAccountingValue[]>(
      auth,
      `customers/${enc(contractId)}/units/${enc(orgUnitId)}/custom-fields/${enc(fieldId)}/values`,
    ),
};

// ---------- Default values & payment ----------

export const defaultValues = {
  get: (auth: Shopper, contractId: string, orgUnitId: string) =>
    bp<unknown>(auth, `customers/${enc(contractId)}/units/${enc(orgUnitId)}/default-values`),
};

export const paymentMethods = {
  list: (auth: Shopper, contractId: string, orgUnitId: string) =>
    bp<unknown>(auth, `customers/${enc(contractId)}/units/${enc(orgUnitId)}/payment-groups`),
};

/** Unwraps list endpoints that answer either `T[]` or `{ data: T[], total }`. */
export function unwrapList<T>(res: BpPage<T[]> | T[] | null | undefined): { items: T[]; total: number } {
  if (!res) return { items: [], total: 0 };
  if (Array.isArray(res)) return { items: res, total: res.length };
  const items = Array.isArray(res.data) ? res.data : [];
  return { items, total: typeof res.total === "number" ? res.total : items.length };
}
