import "server-only";

import { vtexFetch } from "../fetch";

// Contracts the signed-in buyer can shop with: the `contractIds` scope of their
// organization unit (Buyer Portal), read with the app key. Always called with the
// userId/unitId of a validated token, never with client-supplied ids.

export interface BuyerContract {
  id: string;
  name: string;
}

interface Scopes {
  scopes?: { scope?: string; ids?: string[] }[];
}

/** The user's organization unit id (when the token doesn't carry unitId). */
export async function unitIdOfUser(userId: string): Promise<string | null> {
  const unit = await vtexFetch<{ id?: string }>({
    base: "commerce",
    path: `/api/organization-units/v1/${encodeURIComponent(userId)}/unit`,
    auth: { kind: "appKey" },
  }).catch(() => null);
  return unit?.id ?? null;
}

export async function contractsOfUnit(unitId: string): Promise<BuyerContract[]> {
  const res = await vtexFetch<Scopes>({
    base: "commerce",
    path: `/api/organization-units/v1/${encodeURIComponent(unitId)}/scopes`,
    auth: { kind: "appKey" },
  });
  const ids = (res?.scopes ?? []).find((s) => s.scope === "contractIds")?.ids ?? [];
  return Promise.all(
    ids.slice(0, 50).map(async (id) => {
      const cl = await vtexFetch<{ corporateName?: string | null; tradeName?: string | null }>({
        base: "commerce",
        path: `/api/dataentities/CL/documents/${encodeURIComponent(id)}`,
        query: { _fields: "corporateName,tradeName" },
        auth: { kind: "appKey" },
      }).catch(() => null);
      return { id, name: cl?.tradeName || cl?.corporateName || `Contract ${id.slice(0, 8)}` };
    }),
  );
}
