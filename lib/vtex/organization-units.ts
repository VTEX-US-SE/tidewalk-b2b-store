import "server-only";
import { accountHost, vtexGet, type VtexConfig } from "./http";

// Organization Units API (B2B Buyer Portal)
// Reference: https://developers.vtex.com/docs/api-reference/organization-units-api
// Guide:     https://developers.vtex.com/docs/guides/sales-team-management-integration-guide
// The guides show `VtexIdclientAutCookie` auth; app key/token auth is used here and
// must be confirmed on the demo account (an API key is a License Manager user).

export interface VtexOrgUnit {
  id: string;
  name: string;
  parentId?: string | null;
  type?: string;
  path?: string;
}

export interface VtexOrgUnitScope {
  scope: string;
  values: string[];
}

/** GET /api/organization-units/v1/roots */
export async function listRootUnits(cfg: VtexConfig) {
  return vtexGet<VtexOrgUnit[]>(cfg, `${accountHost(cfg)}/api/organization-units/v1/roots`);
}

/** GET /api/organization-units/v1/{organizationUnitId}/children (shallowSearch=false returns the full subtree) */
export async function listChildren(cfg: VtexConfig, unitId: string, shallow = false) {
  return vtexGet<VtexOrgUnit[]>(
    cfg,
    `${accountHost(cfg)}/api/organization-units/v1/${encodeURIComponent(unitId)}/children?shallowSearch=${shallow}`,
  );
}

/** GET /api/organization-units/v1/{organizationUnitId}/scopes (contracts are scope "contractIds") */
export async function getUnitScopes(cfg: VtexConfig, unitId: string) {
  return vtexGet<VtexOrgUnitScope[]>(cfg, `${accountHost(cfg)}/api/organization-units/v1/${encodeURIComponent(unitId)}/scopes`);
}

/** GET /api/vtexid/organization-units/{organizationUnitId}/users */
export async function listUnitUsers(cfg: VtexConfig, unitId: string) {
  return vtexGet<unknown>(cfg, `${accountHost(cfg)}/api/vtexid/organization-units/${encodeURIComponent(unitId)}/users`);
}
