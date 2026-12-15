import "server-only";

import { vtexFetch } from "../fetch";

// Master Data (v1 entities such as CL/AD, v2 JSON-schema entities such as our
// saved carts). All calls use the app key: shopper tokens do not have Dynamic
// Storage access to these entities. Callers MUST constrain `where` clauses and
// document ids with identity taken from the validated shopper session.

const enc = encodeURIComponent;

export interface MdCreateResult {
  Id?: string;
  id?: string;
  DocumentId?: string;
  documentId?: string;
  Href?: string;
}

export function createdId(res: MdCreateResult | null | undefined): string | null {
  return res?.DocumentId ?? res?.documentId ?? res?.Id ?? res?.id ?? null;
}

export const masterData = {
  search: <T>(
    entity: string,
    params: { where?: string; fields: string[]; schema?: string; from?: number; to?: number; sort?: string },
  ) =>
    vtexFetch<T[]>({
      base: "commerce",
      path: `/api/dataentities/${enc(entity)}/search`,
      query: {
        _where: params.where,
        _fields: params.fields.join(","),
        _schema: params.schema,
        _sort: params.sort,
      },
      headers: { "REST-Range": `resources=${params.from ?? 0}-${params.to ?? 99}` },
      auth: { kind: "appKey" },
    }),
  get: <T>(entity: string, id: string, fields: string[], schema?: string) =>
    vtexFetch<T>({
      base: "commerce",
      path: `/api/dataentities/${enc(entity)}/documents/${enc(id)}`,
      query: { _fields: fields.join(","), _schema: schema },
      auth: { kind: "appKey" },
    }),
  create: (entity: string, doc: Record<string, unknown>, schema?: string) =>
    vtexFetch<MdCreateResult>({
      base: "commerce",
      method: "POST",
      path: `/api/dataentities/${enc(entity)}/documents`,
      query: { _schema: schema },
      body: doc,
      auth: { kind: "appKey" },
    }),
  patch: (entity: string, id: string, doc: Record<string, unknown>, schema?: string) =>
    vtexFetch<void>({
      base: "commerce",
      method: "PATCH",
      path: `/api/dataentities/${enc(entity)}/documents/${enc(id)}`,
      query: { _schema: schema },
      body: doc,
      auth: { kind: "appKey" },
    }),
  remove: (entity: string, id: string) =>
    vtexFetch<void>({
      base: "commerce",
      method: "DELETE",
      path: `/api/dataentities/${enc(entity)}/documents/${enc(id)}`,
      auth: { kind: "appKey" },
    }),
  putSchema: (entity: string, schemaName: string, schema: Record<string, unknown>) =>
    vtexFetch<void>({
      base: "commerce",
      method: "PUT",
      path: `/api/dataentities/${enc(entity)}/schemas/${enc(schemaName)}`,
      body: schema,
      auth: { kind: "appKey" },
    }),
};

/** Contract (CL) fields this app reads. */
export interface ContractDocument {
  id: string;
  email?: string;
  corporateName?: string | null;
  tradeName?: string | null;
  priceTables?: string | null;
  tradePolicy?: string | null;
  isActive?: boolean | null;
  approved?: boolean | null;
  prospectWorkflow?: "PENDING" | "APPROVED" | "REJECTED" | null;
}

export const CONTRACT_FIELDS = [
  "id",
  "email",
  "corporateName",
  "tradeName",
  "priceTables",
  "tradePolicy",
  "isActive",
  "approved",
  "prospectWorkflow",
];

/** Reads the shopper's OWN contract. `contractId` must come from the validated session. */
export function getContract(contractId: string) {
  return masterData.get<ContractDocument>("CL", contractId, CONTRACT_FIELDS);
}

/** `priceTables` is a comma/space separated list on CL. */
export function priceTablesOf(contract: Pick<ContractDocument, "priceTables"> | null | undefined): string[] {
  return (contract?.priceTables ?? "")
    .split(/[,\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}
