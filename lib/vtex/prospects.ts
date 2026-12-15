import "server-only";

import { createdId, masterData } from "./clients/master-data";
import { vtexFetch } from "./fetch";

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

export function normalizeProspect(input: ProspectInput) {
  return {
    corporateName: clean(input.corporateName),
    tradeName: clean(input.tradeName),
    document: clean(input.document),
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
    to: 0,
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
    console.error("[prospect] CL search failed", (err as Error).message);
    return { success: false, contractId: null, errorCode: "CONTRACT_FAILED" };
  }

  let contractId: string | null = null;
  try {
    contractId = createdId(
      await masterData.create("CL", {
        email: data.email,
        firstName: data.firstName,
        lastName: data.lastName,
        corporateName: data.corporateName,
        ...(data.tradeName && { tradeName: data.tradeName }),
        document: data.document,
        documentType: "EIN",
        isCorporate: true,
        ...(data.phone && { phone: data.phone }),
        prospectWorkflow: "PENDING",
        approved: false,
        isActive: false,
      }),
    );
  } catch (err) {
    console.error("[prospect] CL create failed", (err as Error).message);
  }
  if (!contractId) return { success: false, contractId: null, errorCode: "CONTRACT_FAILED" };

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
    console.error("[prospect] AD create failed", (err as Error).message, { contractId });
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
    console.error("[prospect] organization unit failed", (err as Error).message, { contractId });
    return { success: true, contractId, errorCode: "ORGANIZATION_UNIT_FAILED" };
  }

  return { success: true, contractId, errorCode: null };
}
