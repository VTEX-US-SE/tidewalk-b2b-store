import { EmptyState } from "@/components/site";
import type { ReactNode } from "react";
import type { BffContract } from "@/lib/bff/contract";
import { bffForRequest, getSessionState, type Session } from "@/lib/session";

/** Shared "connect the BFF" state (SKIN's EmptyState). */
export function ConnectBff({ thing }: { thing: string }) {
  return (
    <EmptyState
      kind="bff"
      resource={thing}
      message="B2B data comes from the seglobal4 VTEX account through the BFF. Set BFF_URL and sign in with a user created in the VTEX admin."
    />
  );
}

export function SignedOut({ thing }: { thing: string }) {
  return <EmptyState kind="empty" title={`Sign in to see ${thing}`} message="Use the account your Tidewalk team created for you in VTEX." action={{ label: "Sign in", href: "/login" }} />;
}

export function BffProblem({ message }: { message: string }) {
  return <EmptyState kind="error" title="The BFF could not answer" message={message} compact />;
}

export function Empty({ children }: { children: ReactNode }) {
  return <EmptyState kind="empty" title=" " message={children} compact />;
}

export type Gate =
  | { ok: true; session: Session; bff: BffContract }
  | { ok: false; view: ReactNode };

/** Resolves the session and BFF client for an account page, or the view to show instead. */
export async function b2bGate(thing: string): Promise<Gate> {
  const state = await getSessionState();
  if (state.status === "no-bff") return { ok: false, view: <ConnectBff thing={thing} /> };
  if (state.status === "signed-out") return { ok: false, view: <SignedOut thing={thing} /> };
  if (state.status === "error") return { ok: false, view: <BffProblem message={state.message} /> };
  const bff = await bffForRequest();
  if (!bff) return { ok: false, view: <ConnectBff thing={thing} /> };
  return { ok: true, session: state.session, bff };
}

/** Runs a BFF read; a failure becomes an inline message instead of breaking the page. */
export async function read<T>(run: () => Promise<T>): Promise<{ data: T; error: null } | { data: null; error: string }> {
  try {
    return { data: await run(), error: null };
  } catch (e) {
    return { data: null, error: (e as Error).message };
  }
}

/** Money in integer cents to $1,234.56. */
export function usd(cents: number | null | undefined) {
  if (cents == null || Number.isNaN(cents)) return "—";
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
}
