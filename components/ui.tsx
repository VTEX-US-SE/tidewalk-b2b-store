import type { ReactNode } from "react";
import type { OrderStatus, QuoteStatus } from "@/lib/domain/types";

export function PageHeader({ title, subtitle, actions, capability }: {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
  capability?: string;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        {capability ? <p className="text-xs font-semibold uppercase tracking-wide text-tide">{capability}</p> : null}
        <h1 className="text-2xl font-semibold">{title}</h1>
        {subtitle ? <div className="mt-1 text-sm text-slate-600">{subtitle}</div> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export function Card({ title, children, className = "", actions, id }: { title?: ReactNode; children: ReactNode; className?: string; actions?: ReactNode; id?: string }) {
  return (
    <section id={id} className={`scroll-mt-4 rounded-lg border border-slate-200 bg-white ${className}`}>
      {title ? (
        <header className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5">
          <h2 className="text-sm font-semibold">{title}</h2>
          {actions}
        </header>
      ) : null}
      <div className="p-4">{children}</div>
    </section>
  );
}

const tones = {
  gray: "bg-slate-100 text-slate-700 ring-slate-200",
  green: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  amber: "bg-amber-50 text-amber-800 ring-amber-200",
  red: "bg-red-50 text-red-700 ring-red-200",
  blue: "bg-sky-50 text-sky-800 ring-sky-200",
  tide: "bg-teal-50 text-teal-800 ring-teal-200",
} as const;

export type Tone = keyof typeof tones;

export function Badge({ children, tone = "gray" }: { children: ReactNode; tone?: Tone }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded px-1.5 py-0.5 text-xs font-medium ring-1 ring-inset ${tones[tone]}`}>
      {children}
    </span>
  );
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
  if (!count) return <span className="text-xs text-slate-500">No reviews yet</span>;
  const full = Math.round(rating);
  return (
    <span className="inline-flex items-center gap-1 text-xs text-slate-600">
      <span aria-hidden="true" className="text-amber-500">
        {"★".repeat(full)}
        <span className="text-slate-300">{"★".repeat(5 - full)}</span>
      </span>
      <span className="sr-only">Rated</span>
      {rating.toFixed(1)} ({count})
    </span>
  );
}

export const btn = {
  primary:
    "inline-flex items-center justify-center rounded-md bg-tide px-3 py-1.5 text-sm font-medium text-white hover:bg-tide-dark disabled:opacity-50",
  secondary:
    "inline-flex items-center justify-center rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-ink hover:bg-slate-50",
  danger:
    "inline-flex items-center justify-center rounded-md border border-red-300 bg-white px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50",
  link: "text-tide underline-offset-2 hover:underline",
};

export const input =
  "rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm focus:border-tide focus:outline-none";

export function Alert({ tone = "amber", children }: { tone?: "amber" | "red" | "green" | "blue"; children: ReactNode }) {
  const c = {
    amber: "border-amber-300 bg-amber-50 text-amber-900",
    red: "border-red-300 bg-red-50 text-red-800",
    green: "border-emerald-300 bg-emerald-50 text-emerald-900",
    blue: "border-sky-300 bg-sky-50 text-sky-900",
  }[tone];
  return (
    <div role={tone === "red" ? "alert" : "status"} className={`mb-4 rounded-md border px-3 py-2 text-sm ${c}`}>
      {children}
    </div>
  );
}

export function SourceNote({ source, error }: { source: "mock" | "vtex-public" | "vtex"; error?: string }) {
  const label = source === "vtex" ? "VTEX APIs" : source === "vtex-public" ? "VTEX Intelligent Search + local B2B data" : "local mock";
  return (
    <p className="mt-2 text-xs text-slate-500">
      Data source: <strong>{label}</strong>
      {error ? <> ({error})</> : null}
    </p>
  );
}
