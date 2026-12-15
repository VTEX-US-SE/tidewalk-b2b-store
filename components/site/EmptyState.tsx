import Link from "next/link";
import type { ReactNode } from "react";
import { cx } from "./cx";

export type EmptyStateKind = "empty" | "bff" | "error";

export type EmptyStateProps = {
  /** "empty": nothing here yet; "bff": the data source is not connected; "error": loading failed. */
  kind?: EmptyStateKind;
  /** What is missing, lower case ("orders", "the catalog"). Used in the default title. */
  resource?: string;
  /** Overrides the default title. */
  title?: string;
  /** Body text. For "error", pass the safe message, never a stack trace. */
  message?: ReactNode;
  /** Primary link, e.g. { label: "Browse the catalog", href: "/catalog" }. */
  action?: { label: string; href: string };
  /** "error" only: link that reloads the route (usually the current path). */
  retryHref?: string;
  /** Extra controls (a client "Try again" button calling error.tsx's reset). */
  children?: ReactNode;
  /** Tighter padding for use inside a card or table. */
  compact?: boolean;
  className?: string;
};

const titles: Record<EmptyStateKind, (r?: string) => string> = {
  empty: (r) => (r ? `No ${r} yet` : "Nothing here yet"),
  bff: (r) => `Connect the BFF to load ${r ?? "this page"}`,
  error: (r) => (r ? `We couldn't load ${r}` : "Something went wrong"),
};
const defaults: Record<EmptyStateKind, string> = {
  empty: "When there is something to show, it will appear here.",
  bff: "This view reads live data from the storefront BFF. Set the BFF URL in the environment and reload.",
  error: "Please try again. If it keeps happening, contact your Tidewalk sales rep.",
};

/** One shared empty / not-connected / error block. Server component. */
export function EmptyState({ kind = "empty", resource, title, message, action, retryHref, children, compact, className }: EmptyStateProps) {
  return (
    <div className={cx("tw-empty", `tw-empty--${kind}`, compact && "tw-empty--compact", className)} role={kind === "error" ? "alert" : "status"}>
      <span className="tw-empty__mark" aria-hidden="true">
        {kind === "error" ? "!" : kind === "bff" ? "⇄" : "∅"}
      </span>
      <p className="tw-empty__title">{title ?? titles[kind](resource)}</p>
      <div className="tw-empty__msg">{message ?? defaults[kind]}</div>
      {action || retryHref || children ? (
        <div className="tw-empty__actions">
          {kind === "error" && retryHref ? (
            <Link href={retryHref} className="tw-btn tw-btn--square tw-btn--sm">
              Try again
            </Link>
          ) : null}
          {action ? (
            <Link href={action.href} className={cx("tw-btn tw-btn--sm", kind === "error" ? "tw-btn--secondary" : "tw-btn--square")}>
              {action.label}
            </Link>
          ) : null}
          {children}
        </div>
      ) : null}
    </div>
  );
}
