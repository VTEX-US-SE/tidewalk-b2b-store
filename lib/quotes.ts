import "server-only";
import { demo } from "./data/demo-store";
import type { Session } from "./session";

/** Quotes the session may see: reps their accounts, ops all, org admins their org, buyers their unit. */
export function visibleQuotes(s: Session) {
  const all = demo().quotes;
  const u = s.user;
  if (u.roles.includes("ops")) return all;
  if (u.roles.includes("sales-rep")) return all.filter((q) => u.accountIds?.includes(q.organizationId));
  if (u.roles.includes("org-admin")) return all.filter((q) => q.organizationId === u.organizationId);
  return all.filter((q) => q.orgUnitId === u.orgUnitId);
}
