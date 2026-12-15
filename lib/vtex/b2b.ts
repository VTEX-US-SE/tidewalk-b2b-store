import "server-only";
import { accountHost, vtexGet, type VtexConfig } from "./http";

// Storefront Roles API
//   GET /api/license-manager/storefront/role                       List storefront roles
//   GET /api/license-manager/storefront/users/{userId}/roles       Get storefront user roles
//   https://developers.vtex.com/docs/guides/storefront-roles
//   https://developers.vtex.com/docs/api-reference/storefront-roles-api
// B2B Contracts (Master Data CL entity)
//   GET /api/dataentities/CL/documents/{id}
//   https://help.vtex.com/en/docs/tutorials/b2b-contracts
//   https://developers.vtex.com/docs/api-reference/master-data-api-v2#get-/api/dataentities/-dataEntityName-/documents/-id-
// Budgets API
//   GET /api/budgets/{contextType}/{contextId}   (contextType = UNIT for B2B)
//   https://developers.vtex.com/docs/guides/budgets-and-allocations

export interface StorefrontRole {
  id: number;
  name: string;
  resources?: { key: string }[];
}

export async function listStorefrontRoles(cfg: VtexConfig) {
  return vtexGet<StorefrontRole[]>(cfg, `${accountHost(cfg)}/api/license-manager/storefront/role`);
}

export async function getStorefrontUserRoles(cfg: VtexConfig, userId: string) {
  return vtexGet<StorefrontRole[]>(
    cfg,
    `${accountHost(cfg)}/api/license-manager/storefront/users/${encodeURIComponent(userId)}/roles`,
  );
}

export interface ContractDocument {
  id: string;
  corporateName?: string;
  tradeName?: string;
  priceTables?: string | string[];
  [key: string]: unknown;
}

export async function getContract(cfg: VtexConfig, contractId: string) {
  return vtexGet<ContractDocument>(
    cfg,
    `${accountHost(cfg)}/api/dataentities/CL/documents/${encodeURIComponent(contractId)}?_fields=_all`,
  );
}

export async function listUnitBudgets(cfg: VtexConfig, unitId: string) {
  return vtexGet<unknown>(cfg, `https://${cfg.account}.${cfg.environment}.com/api/budgets/UNIT/${encodeURIComponent(unitId)}`);
}

/**
 * Predefined storefront role IDs from the Storefront Roles guide, mapped to the
 * demo personas. Used to label mock users with the real role names.
 */
export const PREDEFINED_ROLES = [
  { id: 1, name: "Organizational Unit Admin", resources: ["ManageOrganizationAndContract", "ManageUsers", "ManageBuyingPolicies", "ManageBudgets"] },
  { id: 2, name: "Order Approver", resources: ["ApproveOrders"] },
  { id: 4, name: "Buyer", resources: ["PlaceOrders"] },
  { id: 7, name: "Buyer Organization Manager", resources: ["ViewMyOrgUnitOrders"] },
] as const;
