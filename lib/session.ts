import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { BffError, bffBaseUrl, createBffClient } from "./bff/client";
import type { Contract as BffContractRecord, Me, Organization as BffOrganization } from "./bff/contract";
import { IS_PRICE_KEY } from "./data/is-mapping";
import type { Contract, CustomerProfile, Organization, OrgUnit, PriceList, RoleKey, User } from "./domain/types";

/**
 * Session = whatever the BFF says about the signed-in VTEX user (getMe).
 * The cookie only holds the user's VTEX ID token (from the BFF sign-in) and the
 * organization a sales rep is acting for. Without BFF_URL, or without a token,
 * the shopper is signed out: there is no fake user.
 */
const COOKIE = "tw_session";

export interface SessionCookie {
  /** VTEX ID token returned by the BFF sign-in, forwarded to the BFF as VtexIdclientAutCookie. */
  token: string;
  /** Buyer organization a sales rep acts for (X-Acting-As). */
  actingAs?: string;
}

function secret() {
  return process.env.SESSION_SECRET?.trim() || "tidewalk-demo-only-not-a-secret";
}

function sign(payload: string) {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

function encode(c: SessionCookie) {
  const payload = Buffer.from(JSON.stringify(c)).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

function decode(raw: string | undefined): SessionCookie | null {
  if (!raw) return null;
  const [payload, sig] = raw.split(".");
  if (!payload || !sig) return null;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const c = JSON.parse(Buffer.from(payload, "base64url").toString()) as SessionCookie;
    return typeof c.token === "string" && c.token ? c : null;
  } catch {
    return null;
  }
}

export async function writeSession(c: SessionCookie) {
  (await cookies()).set(COOKIE, encode(c), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
}

export async function clearSession() {
  (await cookies()).delete(COOKIE);
}

export async function readSessionCookie(): Promise<SessionCookie | null> {
  return decode((await cookies()).get(COOKIE)?.value);
}

export interface BuyerContext {
  organization: Organization;
  unit: OrgUnit;
  contract: Contract;
  priceList: PriceList;
}

export interface Session {
  /** The BFF's view of the signed-in user (VTEX ID + Buyer Portal). */
  me: Me;
  /** The buyer organization's contract, when there is one. */
  bffContract: BffContractRecord | null;
  token: string;
  actingAs: string | null;
  /** Compatibility view of `me` for components written against the earlier shape. */
  user: User;
  /** Who orders are placed for: the user, or the organization a rep acts for. */
  buyer: User | null;
  isImpersonating: boolean;
  context: BuyerContext | null;
  can: { buy: boolean; approve: boolean; manageOrg: boolean; sell: boolean; seeAllOrders: boolean };
}

export type SessionState =
  | { status: "no-bff" }
  | { status: "signed-out" }
  | { status: "error"; message: string }
  | { status: "signed-in"; session: Session };

const has = (list: string[], re: RegExp) => list.some((x) => re.test(x));

/** Maps the BFF's roles and storefront resources to what the UI shows or hides (display only; the BFF enforces). */
export function permissionsFrom(me: Me) {
  const all = [...me.roles, ...me.resources];
  // Reps hold Buyer + Contract Manager roles too, so the BFF's `kind` decides, not role names.
  const sell = me.kind === "sales-rep";
  return {
    buy: Boolean(me.organization || me.actingAs) && (has(all, /buy|order|purchas|admin/i) || sell),
    approve: has(all, /approv/i),
    manageOrg: has(all, /admin|manage.*(user|organi|unit)/i),
    sell,
    seeAllOrders: sell || has(all, /admin|view.*all/i),
  };
}

function roleKeys(me: Me): RoleKey[] {
  const p = permissionsFrom(me);
  const out: RoleKey[] = [];
  if (p.buy) out.push("buyer");
  if (p.approve) out.push("approver");
  if (p.manageOrg) out.push("org-admin");
  if (p.sell) out.push("sales-rep");
  return out;
}

/** Builds the session from the BFF's getMe and getContract answers. Pure: used by getSessionState and tests. */
export function sessionFromMe(
  me: Me,
  contract: BffContractRecord | null,
  token: string,
  actingAs: string | null,
  org: BffOrganization | null = null,
): Session {
  const unitDetail = org?.units.find((u) => u.id === me.orgUnit?.id) ?? null;
  const orgId = me.actingAs?.organizationId ?? me.organization?.id ?? null;
  const orgName = me.actingAs?.name ?? me.organization?.name ?? "";
  const user: User = {
    id: me.user.id,
    name: me.user.name,
    email: me.user.email,
    title: me.user.title ?? me.roles[0] ?? "",
    roles: roleKeys(me),
    organizationId: me.organization?.id ?? null,
    orgUnitId: me.orgUnit?.id ?? null,
  };
  let context: BuyerContext | null = null;
  if (orgId) {
    const organization: Organization = {
      id: orgId,
      name: orgName,
      contractId: contract?.id ?? me.contractId ?? "",
      profile: (contract?.customerClass ?? "") as CustomerProfile,
      region: org?.region ?? "East",
      salesRepId: me.salesRep?.id ?? org?.salesRep?.id ?? "",
    };
    const unit: OrgUnit = {
      id: me.orgUnit?.id ?? orgId,
      organizationId: orgId,
      parentId: me.orgUnit?.parentId ?? null,
      name: me.orgUnit?.name ?? orgName,
      kind: me.orgUnit?.kind === "Store" ? "Store" : "HQ",
      address: unitDetail?.address
        ? { street: unitDetail.address.street, city: unitDetail.address.city, state: unitDetail.address.state, zip: unitDetail.address.zip }
        : { street: "", city: "", state: "", zip: "" },
      costCenters: (unitDetail?.costCenters ?? (me.costCenter ? [me.costCenter] : [])).map((c) => ({ id: c.id, code: c.code, name: c.name })),
      // Limits come from VTEX buying policies via the BFF (display only; the BFF enforces). NaN = no rule.
      approvalLimit: unitDetail?.approvalLimitCents != null ? unitDetail.approvalLimitCents / 100 : Number.NaN,
      discountLimitPct: unitDetail?.discountLimitPct ?? Number.NaN,
    };
    context = {
      organization,
      unit,
      contract: {
        id: contract?.id ?? "",
        organizationId: orgId,
        name: contract?.corporateName ?? orgName,
        priceListId: IS_PRICE_KEY,
        collections: contract?.collections ?? [],
        paymentTerms: contract?.paymentTerms ?? [],
        tradePolicy: contract?.tradePolicy ?? me.tradePolicy ?? "1",
        creditLimit: contract?.creditLimitCents ?? 0,
      },
      priceList: { id: IS_PRICE_KEY, name: me.priceTable ?? contract?.priceTable ?? "" },
    };
  }
  return {
    me,
    bffContract: contract,
    token,
    actingAs,
    user,
    buyer: orgId ? { ...user, organizationId: orgId } : null,
    isImpersonating: Boolean(me.actingAs),
    context,
    can: permissionsFrom(me),
  };
}

/** Where the shopper stands: no BFF configured, signed out, BFF error, or signed in. */
export async function getSessionState(): Promise<SessionState> {
  if (!bffBaseUrl()) return { status: "no-bff" };
  const cookie = await readSessionCookie();
  if (!cookie) return { status: "signed-out" };
  const client = createBffClient({ userToken: cookie.token, actingAs: cookie.actingAs ?? null });
  try {
    const me = await client.getMe();
    const orgId = me.actingAs?.organizationId ?? me.organization?.id ?? null;
    const [contract, org] = await Promise.all([
      me.contractId ? client.getContract(me.contractId).catch(() => null) : null,
      orgId ? client.getOrganization(orgId).catch(() => null) : null,
    ]);
    return { status: "signed-in", session: sessionFromMe(me, contract, cookie.token, cookie.actingAs ?? null, org) };
  } catch (e) {
    if (e instanceof BffError && e.code === "UNAUTHENTICATED") return { status: "signed-out" };
    return { status: "error", message: (e as Error).message };
  }
}

/** The signed-in session, or null (no BFF, signed out, or the BFF failed). */
export async function getSession(): Promise<Session | null> {
  const s = await getSessionState();
  return s.status === "signed-in" ? s.session : null;
}

/** BFF client for the current shopper, or null without BFF_URL. Server-only. */
export async function bffForRequest() {
  if (!bffBaseUrl()) return null;
  const cookie = await readSessionCookie();
  return createBffClient({ userToken: cookie?.token ?? null, actingAs: cookie?.actingAs ?? null });
}

// ---- Removed demo personas. Kept as empty stubs so older components compile; delete with them.

/** @deprecated Users come from VTEX (created in the admin); there are no demo personas. Always []. */
export function demoPersonas(): { group: string; label: string; personas: { id: string; name: string; email: string; group: string; title: string; organizationName: string | null; unitName: string | null }[] }[] {
  return [];
}

/** @deprecated Units come from the BFF (getOrganization). Always []. */
export function unitsFor(user: User): OrgUnit[] {
  void user;
  return [];
}

/** @deprecated Users come from the BFF. Always null. */
export function userById(id: string | undefined): User | null {
  void id;
  return null;
}
