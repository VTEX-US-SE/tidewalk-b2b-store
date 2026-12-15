import type { ReactNode } from "react";
import type { OrderStatus, QuoteStatus } from "@/lib/domain/types";

/**
 * Account-area UI kit in the Buyer Portal "Organization Account" style, built on
 * the site skin's tokens and classes (app/site.css: tw-btn, --tw-*). Same API as
 * components/ui.tsx so capability pages switch by changing the import.
 */

export function PageHeader({ title, subtitle, actions, capability }: {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
  capability?: string;
}) {
  return (
    <header className="tw-acc-head">
      <div className="min-w-0">
        {capability ? <p className="tw-acc-eyebrow">{capability}</p> : null}
        <h1 className="tw-acc-title">{title}</h1>
        {subtitle ? <div className="tw-acc-desc">{subtitle}</div> : null}
      </div>
      {actions ? <div className="tw-acc-actions">{actions}</div> : null}
    </header>
  );
}

export function Card({ title, children, className = "", actions, id }: { title?: ReactNode; children: ReactNode; className?: string; actions?: ReactNode; id?: string }) {
  return (
    <section id={id} className={`tw-acc-card ${className}`}>
      {title ? (
        <header className="tw-acc-card__head">
          <h2>{title}</h2>
          {actions}
        </header>
      ) : null}
      <div className="tw-acc-card__body">{children}</div>
    </section>
  );
}

const tones = ["gray", "green", "amber", "red", "blue", "tide"] as const;
export type Tone = (typeof tones)[number];

/** Status pill. */
export function Badge({ children, tone = "gray" }: { children: ReactNode; tone?: Tone }) {
  return <span className={`tw-pill tw-pill--${tone}`}>{children}</span>;
}

const orderTone: Record<OrderStatus, Tone> = {
  "pending-approval": "amber",
  approved: "blue",
  rejected: "red",
  handling: "blue",
  invoiced: "tide",
  shipped: "tide",
  delivered: "green",
};

const orderLabel: Record<OrderStatus, string> = {
  "pending-approval": "Pending approval",
  approved: "Approved",
  rejected: "Rejected",
  handling: "In handling",
  invoiced: "Invoiced",
  shipped: "Shipped",
  delivered: "Delivered",
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <Badge tone={orderTone[status]}>{orderLabel[status]}</Badge>;
}

const quoteTone: Record<QuoteStatus, Tone> = {
  draft: "gray",
  submitted: "amber",
  countered: "blue",
  accepted: "green",
  declined: "red",
  ordered: "green",
};

const quoteLabel: Record<QuoteStatus, string> = {
  draft: "Draft",
  submitted: "Waiting for rep",
  countered: "Counter-offer",
  accepted: "Accepted",
  declined: "Declined",
  ordered: "Ordered",
};

export function QuoteStatusBadge({ status }: { status: QuoteStatus }) {
  return <Badge tone={quoteTone[status]}>{quoteLabel[status]}</Badge>;
}

export function Stars({ rating, count }: { rating: number; count: number }) {
  if (!count) return <span className="text-xs text-[var(--tw-muted)]">No reviews yet</span>;
  const full = Math.round(rating);
  return (
    <span className="inline-flex items-center gap-1 text-xs text-[var(--tw-muted)]">
      <span aria-hidden="true" className="text-[var(--tw-ink)]">
        {"★".repeat(full)}
        <span className="text-[var(--tw-gray-300)]">{"★".repeat(5 - full)}</span>
      </span>
      <span className="sr-only">Rated</span>
      {rating.toFixed(1)} ({count})
    </span>
  );
}

/** Class names for buttons and links: the skin's pill buttons, small size. */
export const btn = {
  primary: "tw-btn tw-btn--primary tw-btn--sm",
  secondary: "tw-btn tw-btn--secondary tw-btn--sm",
  danger: "tw-btn tw-btn--secondary tw-btn--sm tw-acc-danger",
  link: "tw-acc-link",
};

export const input = "tw-acc-input";

export function Alert({ tone = "amber", children }: { tone?: "amber" | "red" | "green" | "blue"; children: ReactNode }) {
  return (
    <div role={tone === "red" ? "alert" : "status"} className={`tw-acc-alert tw-acc-alert--${tone}`}>
      {children}
    </div>
  );
}

export function SourceNote({ source, error }: { source: "mock" | "vtex-public" | "vtex"; error?: string }) {
  const label = source === "vtex" ? "VTEX APIs" : source === "vtex-public" ? "VTEX Intelligent Search + local B2B data" : "local mock";
  return (
    <p className="mt-2 text-xs text-[var(--tw-muted-2)]">
      Data source: <strong>{label}</strong>
      {error ? <> ({error})</> : null}
    </p>
  );
}
