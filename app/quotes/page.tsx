import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AccountShell } from "@/components/store/account/AccountShell";
import { btn, EmptyState, PageHeader, PageSkeleton, Pill, statusTone } from "@/components/store/ui";
import { QUOTES_QUERY } from "@/lib/graphql/operations";
import { formatCents, formatDate } from "@/lib/store/product";
import { gqlServer, requireViewer } from "@/lib/store/server";

export const metadata: Metadata = { title: "Quotes" };

const FILTERS = [
  { label: "All", value: "" },
  { label: "Drafts", value: "Draft" },
  { label: "Requested", value: "Requested,InReview" },
  { label: "Ready to review", value: "Reviewed" },
  { label: "Converted", value: "ConvertedToCart" },
  { label: "Declined / expired", value: "Declined,Expired" },
];

type Search = Record<string, string | string[] | undefined>;

export default function QuotesPage({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <AccountShell>
      <PageHeader
        title="Quotes"
        description="Negotiate prices on volume orders with your Tidewalk rep. Start one from your cart or from a product's size run."
        actions={
          <Link href="/cart" className={btn.primary}>
            New quote from cart
          </Link>
        }
      />
      <Suspense fallback={<PageSkeleton />}>
        <QuoteList searchParams={searchParams} />
      </Suspense>
    </AccountShell>
  );
}

async function QuoteList({ searchParams }: { searchParams: Promise<Search> }) {
  await requireViewer("/quotes");
  const sp = await searchParams;
  const status = typeof sp.status === "string" ? sp.status : "";
  const page = Math.max(1, Number(sp.page) || 1);
  const { quotes } = await gqlServer<{
    quotes: { total: number; page: number; pageSize: number; items: { id: string; label: string | null; status: string; createdAt: string; expiresAt: string | null; lastUpdate: string | null; totalCents: number; totalQuantity: number }[] };
  }>(QUOTES_QUERY, { status: status ? status.split(",") : null, page, pageSize: 25 });

  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f.label}
            href={f.value ? `/quotes?status=${f.value}` : "/quotes"}
            className={`rounded-full border px-3 py-1.5 text-xs font-medium ${f.value === status ? "border-brand bg-brand text-white" : "border-line bg-white text-ink hover:border-brand"}`}
          >
            {f.label}
          </Link>
        ))}
      </div>
      {quotes.items.length === 0 ? (
        <EmptyState title="No quotes yet">Add products to your cart, then choose “Request a quote” to send them to your rep.</EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-card border border-line bg-white">
          <table className="data">
            <thead>
              <tr>
                <th>Quote</th>
                <th>Status</th>
                <th>Created</th>
                <th>Expires</th>
                <th className="text-right">Units</th>
                <th className="text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {quotes.items.map((q) => (
                <tr key={q.id} className="hover:bg-brand-tint/40">
                  <td>
                    <Link href={`/quotes/${q.id}`} className="font-medium text-brand hover:underline">
                      {q.label || `Quote ${q.id.slice(0, 8)}`}
                    </Link>
                  </td>
                  <td>
                    <Pill tone={statusTone(q.status)}>{q.status.replace(/([a-z])([A-Z])/g, "$1 $2")}</Pill>
                  </td>
                  <td>{formatDate(q.createdAt)}</td>
                  <td>{formatDate(q.expiresAt)}</td>
                  <td className="text-right">{q.totalQuantity}</td>
                  <td className="text-right font-medium">{formatCents(q.totalCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {quotes.total > page * quotes.pageSize && (
        <div className="mt-4 text-center">
          <Link href={`/quotes?${new URLSearchParams({ ...(status ? { status } : {}), page: String(page + 1) })}`} className={btn.secondary}>
            Next page
          </Link>
        </div>
      )}
    </>
  );
}
