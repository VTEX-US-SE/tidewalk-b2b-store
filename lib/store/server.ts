import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";

import { executeGraphQL } from "@/lib/graphql/execute";
import { getVtexConfig } from "@/lib/vtex/config";
import { authCookieName, decodeVtexToken } from "@/lib/vtex/cookies";

// Server-side data access for pages: everything goes through the in-repo
// GraphQL API (lib/graphql), in-process, as the current shopper.

export type GqlError = Error & { status?: number };

export const gqlServer = executeGraphQL;

/** Runs an operation; returns null on 401/403 (logged out / not allowed) instead of throwing. */
export async function gqlOrNull<T>(query: string, variables?: Record<string, unknown>): Promise<T | null> {
  try {
    return await executeGraphQL<T>(query, variables);
  } catch (err) {
    const status = (err as GqlError).status;
    if (status === 401 || status === 403) return null;
    throw err;
  }
}

/** Cheap check (no network): is there a non-expired VTEX auth cookie? */
export const hasAuthCookie = cache(async (): Promise<boolean> => {
  const token = (await cookies()).get(authCookieName(getVtexConfig().account))?.value;
  if (!token) return false;
  const exp = decodeVtexToken(token)?.exp;
  if (!exp) return true;
  // Expiry is checked per request: opt out of prerendering before reading the clock.
  await connection();
  return exp * 1000 > Date.now();
});

export interface Viewer {
  userId: string;
  email: string;
  name: string | null;
  firstName: string;
  isRepresentative: boolean;
  roles: string[];
  contractId: string | null;
  contract: { id: string; name: string | null; corporateName: string | null; priceTables: string[] } | null;
  orgUnit: { id: string; name: string; path: string[] } | null;
}

const VIEWER_QUERY = /* GraphQL */ `
  query Viewer {
    b2bSession {
      userId email name isRepresentative roles contractId
      contract { id name corporateName priceTables }
      orgUnit { id name path }
    }
  }
`;

/** The logged-in buyer (validated with VTEX ID), memoized per request. */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  if (!(await hasAuthCookie())) return null;
  try {
    const data = await gqlOrNull<{ b2bSession: Omit<Viewer, "firstName"> | null }>(VIEWER_QUERY);
    const s = data?.b2bSession;
    if (!s) return null;
    const firstName = (s.name ?? s.email).split(/[\s@]/)[0];
    return { ...s, firstName: firstName.charAt(0).toUpperCase() + firstName.slice(1) };
  } catch (err) {
    console.error("[store] viewer lookup failed", (err as Error).message);
    return null;
  }
});

export const isApprover = (v: Viewer | null) =>
  Boolean(v?.roles.some((r) => /approv|admin/i.test(r)));

/** Viewer or redirect to /login (call inside a Suspense boundary). */
export async function requireViewer(next: string): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer) redirect(`/login?next=${encodeURIComponent(next)}`);
  return viewer;
}
