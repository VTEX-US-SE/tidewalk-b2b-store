import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import type { Contract, Organization, OrgUnit, PriceList, User } from "./domain/types";
import { world } from "./mock/world";

/**
 * Demo session: a signed cookie with the chosen persona, the org unit they
 * buy for, and (for sales reps) the buyer they are acting as.
 *
 * Real VTEX auth is VTEX ID (storefront login sets VtexIdclientAutCookie); in a
 * Buyer Portal store the user's unit comes from GET /api/organization-units/v1/{userId}/unit
 * and roles from the Storefront Roles API. See docs/VTEX_APIS.md.
 */
const COOKIE = "tw_session";

export interface SessionCookie {
  userId: string;
  unitId?: string;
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
    return JSON.parse(Buffer.from(payload, "base64url").toString()) as SessionCookie;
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
  /** The person logged in. */
  user: User;
  /** Who the cart and orders belong to: the impersonated buyer, or the user. */
  buyer: User | null;
  isImpersonating: boolean;
  context: BuyerContext | null;
  can: {
    buy: boolean;
    approve: boolean;
    manageOrg: boolean;
    sell: boolean;
    seeAllOrders: boolean;
  };
}

export function userById(id: string | undefined) {
  return world().users.find((u) => u.id === id) ?? null;
}

export function unitsFor(user: User): OrgUnit[] {
  if (!user.organizationId) return [];
  const home = world().orgUnits.find((u) => u.id === user.orgUnitId);
  // HQ world().users can buy for every unit of their organization; store world().users for their own store.
  if (home?.kind === "HQ") return world().orgUnits.filter((u) => u.organizationId === user.organizationId);
  return home ? [home] : [];
}

export function buyerContext(buyer: User, unitId?: string): BuyerContext | null {
  const organization = world().organizations.find((o) => o.id === buyer.organizationId);
  if (!organization) return null;
  const allowed = unitsFor(buyer);
  const unit = allowed.find((u) => u.id === unitId) ?? allowed.find((u) => u.id === buyer.orgUnitId) ?? allowed[0];
  const contract = world().contracts.find((c) => c.id === organization.contractId);
  const priceList = world().priceLists.find((p) => p.id === contract?.priceListId);
  if (!unit || !contract || !priceList) return null;
  return { organization, unit, contract, priceList };
}

/** Persona used when there is no session cookie, so every page renders without a sign-in gate. */
export const DEFAULT_PERSONA_ID = "u-freshway-casey";

export function defaultPersona(): User | null {
  const users = world().users;
  return users.find((u) => u.id === DEFAULT_PERSONA_ID) ?? users.find((u) => u.roles.includes("buyer") && !u.roles.includes("org-admin")) ?? null;
}

/** The signed-in persona, or the default buyer persona when no cookie is set. */
export async function getSession(): Promise<Session | null> {
  const cookie = await readSessionCookie();
  if (cookie && userById(cookie.userId)) return sessionFor(cookie);
  const fallback = defaultPersona();
  return fallback ? sessionFor({ userId: fallback.id }) : null;
}

export type PersonaGroup = "buyer" | "approver" | "org-manager" | "sales-rep" | "sales-admin";

export interface Persona {
  id: string;
  name: string;
  email: string;
  group: PersonaGroup;
  /** e.g. "Buyer" or "Sales Representative, Northeast (NY, NJ, MA, CT, PA)". */
  title: string;
  organizationName: string | null;
  unitName: string | null;
}

export const PERSONA_GROUP_LABELS: Record<PersonaGroup, string> = {
  buyer: "Buyers",
  approver: "Approvers",
  "org-manager": "Organization managers",
  "sales-rep": "Sales reps",
  "sales-admin": "Sales admin",
};

function groupOf(u: User): PersonaGroup {
  if (u.roles.includes("ops")) return "sales-admin";
  if (u.roles.includes("sales-rep")) return "sales-rep";
  if (u.roles.includes("org-admin")) return "org-manager";
  if (u.roles.includes("approver")) return "approver";
  return "buyer";
}

/** Demo personas grouped by role, for the "Viewing as" switcher and the sign-in page. */
export function demoPersonas(): { group: PersonaGroup; label: string; personas: Persona[] }[] {
  const w = world();
  const all: Persona[] = w.users.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    group: groupOf(u),
    title: u.title,
    organizationName: w.organizations.find((o) => o.id === u.organizationId)?.name ?? null,
    unitName: w.orgUnits.find((x) => x.id === u.orgUnitId)?.name ?? null,
  }));
  return (Object.keys(PERSONA_GROUP_LABELS) as PersonaGroup[])
    .map((group) => ({ group, label: PERSONA_GROUP_LABELS[group], personas: all.filter((p) => p.group === group) }))
    .filter((g) => g.personas.length);
}

/** Persona by email (case-insensitive), for the demo sign-in form. */
export function personaByEmail(email: string): User | null {
  const e = email.trim().toLowerCase();
  return world().users.find((u) => u.email.toLowerCase() === e) ?? null;
}

/** Builds the session for a (verified) cookie payload. Pure: used by getSession and tests. */
export function sessionFor(c: SessionCookie | null): Session | null {
  const user = userById(c?.userId);
  if (!c || !user) return null;
  const isRep = user.roles.includes("sales-rep");
  const target = isRep ? userById(c.actingAs) : null;
  const canActAs = target && target.organizationId && user.accountIds?.includes(target.organizationId);
  const buyer = isRep ? (canActAs ? target : null) : user.organizationId ? user : null;
  const context = buyer ? buyerContext(buyer, c.unitId) : null;
  return {
    user,
    buyer,
    isImpersonating: Boolean(isRep && buyer),
    context,
    can: {
      buy: Boolean(context) && (user.roles.includes("buyer") || isRep),
      approve: user.roles.includes("approver") || user.roles.includes("ops"),
      manageOrg: user.roles.includes("org-admin"),
      sell: isRep,
      seeAllOrders: isRep || user.roles.includes("ops"),
    },
  };
}
