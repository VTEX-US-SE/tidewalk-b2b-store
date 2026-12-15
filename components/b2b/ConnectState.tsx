import { EmptyState } from "@/components/site/EmptyState";
import type { ConnectState } from "./b2b-view";

/**
 * Empty state for a B2B block whose data comes from the BFF (SKIN's
 * EmptyState): BFF not connected, signed out, call failed, or no data.
 */
export function ConnectNote({ state, what, compact = true }: { state: ConnectState; what: string; compact?: boolean }) {
  if (state === "no-bff") return <EmptyState kind="bff" resource={what} compact={compact} message="Live B2B data comes from the storefront BFF." />;
  if (state === "signed-out") {
    return <EmptyState kind="empty" title={`Sign in to see ${what}`} message="Your organization's prices, orders and quotes show after sign-in." action={{ label: "Sign in", href: "/login" }} compact={compact} />;
  }
  if (state === "error") return <EmptyState kind="error" resource={what} compact={compact} />;
  return <EmptyState kind="error" resource={what} message="The BFF did not answer for this block." compact={compact} />;
}
