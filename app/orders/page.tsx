import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AccountShell } from "@/components/store/account/AccountShell";
import { OrdersTable } from "@/components/store/account/OrdersTable";
import { btn, EmptyState, PageHeader, PageSkeleton } from "@/components/store/ui";
import { ORDERS_QUERY } from "@/lib/graphql/operations";
import type { OrderListItem } from "@/lib/store/orders";
import { gqlServer, requireViewer } from "@/lib/store/server";

export const metadata: Metadata = { title: "Orders" };

type Search = Record<string, string | string[] | undefined>;

export default function OrdersPage({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <AccountShell>
      <PageHeader title="Orders" description="Every order placed by your organization unit, with status and delivery." />
      <Suspense fallback={<PageSkeleton />}>
        <Orders searchParams={searchParams} />
      </Suspense>
    </AccountShell>
  );
}

async function Orders({ searchParams }: { searchParams: Promise<Search> }) {
  await requireViewer("/orders");
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const { listUserOrders } = await gqlServer<{ listUserOrders: { list: OrderListItem[] | null; paging: { pages: number | null; total: number | null } | null } | null }>(
    ORDERS_QUERY,
    { page, perPage: 20 },
  );
  const list = listUserOrders?.list ?? [];
  if (!list.length && page === 1) {
    return (
      <EmptyState title="No orders yet" action={<Link href="/quick-order" className={btn.primary}>Start a quick order</Link>}>
        Orders you place through checkout show up here.
      </EmptyState>
    );
  }
  const pages = listUserOrders?.paging?.pages ?? 1;
  return (
    <>
      <OrdersTable orders={list} />
      <div className="mt-4 flex justify-between text-sm text-muted">
        <span>
          Page {page} of {pages} · {listUserOrders?.paging?.total ?? list.length} orders
        </span>
        <span className="flex gap-2">
          {page > 1 && <Link className={btn.ghost} href={`/orders?page=${page - 1}`}>Previous</Link>}
          {page < pages && <Link className={btn.ghost} href={`/orders?page=${page + 1}`}>Next</Link>}
        </span>
      </div>
    </>
  );
}
