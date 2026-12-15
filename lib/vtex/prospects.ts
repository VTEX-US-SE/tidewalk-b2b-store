import "server-only";

import { createdId, masterData } from "./clients/master-data";
import { VtexHttpError, vtexFetch } from "./fetch";

// "Request to buy": a company applies to become a buyer organization.
// Follows https://developers.vtex.com/docs/guides/b2b-prospect-management and
// the `registerProspect` mutation of faststore-usb2b6:
//
//   1. CL contract with prospectWorkflow PENDING, approved false, isActive false
//   2. AD commercial address owned by the contract (required before approval)
//   3. Organization unit whose `contractIds` scope holds the contract (required before approval)
//
// The merchant then reviews it in the Admin (prospect review) and provisions users.
// App key needs: Dynamic Storage "Insert or update document" (CL, AD) and
// Organization Units "Edit_Organization_Unit".

export interface ProspectInput {
  corporateName: string;
  tradeName?: string | null;
  /** Tax ID (EIN). */
  document: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string | null;
  street: string;
  number: string;
  complement?: string | null;
  city: string;
  /** Two-letter US state code. */
  state: string;
  /** Five-digit US ZIP code. */
  postalCode: string;
}

export type ProspectErrorCode =
  | "VALIDATION"
  | "ALREADY_REGISTERED"
  /** The store's app key lacks a License Manager resource for a required call (VTEX 401/403). */
  | "NOT_AUTHORIZED"
  | "CONTRACT_FAILED"
  | "ADDRESS_FAILED"
  | "ORGANIZATION_UNIT_FAILED";

export interface RegisterProspectResult {
  /** True when the prospect contract was created (follow-up records may still have failed, see errorCode). */
  success: boolean;
  contractId: string | null;
  errorCode: ProspectErrorCode | null;
  /** Field names that failed validation (only with VALIDATION). */
  invalidFields?: string[];
}

const MAX = 300;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const STATE = /^[A-Z]{2}$/;
const ZIP = /^\d{5}$/;
const EIN = /^\d{2}-?\d{7}$/;

const clean = (v: string | null | undefined) => (v ?? "").replace(/[\u0000-\u001f]/g, "").trim().slice(0, MAX);

/** "124567765" / "12 4567765" -> "12-4567765" (the format seglobal4 contracts use). Anything else is left for validation. */
function normalizeEin(v: string): string {
  const digits = v.replace(/\D/g, "");
  return digits.length === 9 && /^[\d\s-]+$/.test(v) ? `${digits.slice(0, 2)}-${digits.slice(2)}` : v;
}

/**
 * Status and VTEX message of a failed call, for server logs. VTEX error bodies
 * carry `Message`/`message`; emails are redacted and credentials never appear there.
 */
function describeFailure(err: unknown): string {
  if (err instanceof VtexHttpError) {
    const b = err.body as { Message?: unknown; message?: unknown; error?: { message?: unknown } } | string | null;
    const raw =
      typeof b === "string" ? b : (b?.Message ?? b?.message ?? b?.error?.message ?? (b ? JSON.stringify(b) : ""));
    const msg = String(raw ?? "")
      .replace(/[^\s@"]+@[^\s@"]+/g, "<email>")
      .slice(0, 300);
    return `status ${err.status}${msg ? `: ${msg}` : ""}`;
  }
  return (err as Error)?.message ?? String(err);
}

/** 401/403 from VTEX means a missing app-key permission, not a transient failure. */
function failureCode(err: unknown, fallback: ProspectErrorCode): ProspectErrorCode {
  return err instanceof VtexHttpError && (err.status === 401 || err.status === 403) ? "NOT_AUTHORIZED" : fallback;
}

export function normalizeProspect(input: ProspectInput) {
  return {
    corporateName: clean(input.corporateName),
    tradeName: clean(input.tradeName),
    document: normalizeEin(clean(input.document)),
    firstName: clean(input.firstName),
    lastName: clean(input.lastName),
    email: clean(input.email).toLowerCase(),
    phone: clean(input.phone),
    street: clean(input.street),
    number: clean(input.number),
    complement: clean(input.complement),
    city: clean(input.city),
    state: clean(input.state).toUpperCase(),
    postalCode: clean(input.postalCode).replace(/\D/g, ""),
  };
}
export type NormalizedProspect = ReturnType<typeof normalizeProspect>;

export function validateProspect(data: NormalizedProspect): string[] {
  const invalid: string[] = [];
  const required: (keyof NormalizedProspect)[] = [
    "corporateName",
    "document",
    "firstName",
    "lastName",
    "email",
    "street",
    "number",
    "city",
    "state",
    "postalCode",
  ];
  for (const key of required) if (!data[key]) invalid.push(key);
  if (data.email && !EMAIL.test(data.email)) invalid.push("email");
  if (data.state && !STATE.test(data.state)) invalid.push("state");
  if (data.postalCode && !ZIP.test(data.postalCode)) invalid.push("postalCode");
  if (data.document && !EIN.test(data.document)) invalid.push("document");
  return [...new Set(invalid)];
}

async function contractExists(email: string): Promise<boolean> {
  // Master Data v1 `_where` with an email: quote it and strip quotes from the value.
  const res = await masterData.search<{ id: string }>("CL", {
    where: `email="${email.replace(/["\\]/g, "")}"`,
    fields: ["id"],
    // One result is enough; Master Data rejects an empty range ("resources=0-0") with 400.
    to: 1,
  });
  return res.length > 0;
}

export async function registerProspect(input: ProspectInput): Promise<RegisterProspectResult> {
  const data = normalizeProspect(input);
  const invalidFields = validateProspect(data);
  if (invalidFields.length) return { success: false, contractId: null, errorCode: "VALIDATION", invalidFields };

  try {
    // Same answer whether the email is a prospect or an active customer; we do not
    // reveal which (avoids account enumeration beyond "already registered").
    if (await contractExists(data.email)) return { success: false, contractId: null, errorCode: "ALREADY_REGISTERED" };
  } catch (err) {
    console.error("[prospect] CL search failed:", describeFailure(err));
    return { success: false, contractId: null, errorCode: failureCode(err, "CONTRACT_FAILED") };
  }

  let contractId: string | null = null;
  let contractError: ProspectErrorCode = "CONTRACT_FAILED";
  try {
    contractId = createdId(
      await masterData.create("CL", {
        email: data.email,
        firstName: data.firstName,
        lastName: data.lastName,
        corporateName: data.corporateName,
        ...(data.tradeName && { tradeName: data.tradeName }),
        document: data.document,
        // Existing seglobal4 contracts (and the Admin "Company reg. no." column) use corporateDocument.
        corporateDocument: data.document,
        documentType: "EIN",
        isCorporate: true,
        ...(data.phone && { phone: data.phone }),
        prospectWorkflow: "PENDING",
        approved: false,
        isActive: false,
      }),
    );
  } catch (err) {
    console.error("[prospect] CL create failed:", describeFailure(err));
    contractError = failureCode(err, "CONTRACT_FAILED");
  }
  if (!contractId) return { success: false, contractId: null, errorCode: contractError };

  try {
    await masterData.create("AD", {
      userId: contractId,
      addressType: "commercial",
      addressName: "Main",
      receiverName: `${data.firstName} ${data.lastName}`,
      country: "USA",
      state: data.state,
      postalCode: data.postalCode,
      city: data.city,
      street: data.street,
      number: data.number,
      ...(data.complement && { complement: data.complement }),
      isActive: true,
    });
  } catch (err) {
    console.error("[prospect] AD create failed:", describeFailure(err), { contractId });
    return { success: true, contractId, errorCode: "ADDRESS_FAILED" };
  }

  try {
    const unit = await vtexFetch<{ id?: string; Id?: string; organizationUnitId?: string }>({
      base: "commerce",
      method: "POST",
      path: "/api/organization-units/v1",
      body: { name: data.corporateName, type: "Buyer Org" },
      auth: { kind: "appKey" },
    });
    const unitId = unit?.id ?? unit?.Id ?? unit?.organizationUnitId;
    if (!unitId) throw new Error("organization unit returned no id");
    await vtexFetch({
      base: "commerce",
      method: "POST",
      path: `/api/organization-units/v1/${encodeURIComponent(unitId)}/scopes/contractIds`,
      body: { ids: [contractId] },
      auth: { kind: "appKey" },
    });
  } catch (err) {
    console.error("[prospect] organization unit failed:", describeFailure(err), { contractId });
    return { success: true, contractId, errorCode: "ORGANIZATION_UNIT_FAILED" };
  }

  return { success: true, contractId, errorCode: null };
}
