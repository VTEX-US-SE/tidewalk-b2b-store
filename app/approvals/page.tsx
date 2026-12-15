import type { Metadata } from "next";
import { Suspense } from "react";

import { AccountShell } from "@/components/store/account/AccountShell";
import { OrdersTable } from "@/components/store/account/OrdersTable";
import { EmptyState, PageHeader, PageSkeleton } from "@/components/store/ui";
import { ORDERS_QUERY } from "@/lib/graphql/operations";
import type { OrderListItem } from "@/lib/store/orders";
import { gqlServer, requireViewer } from "@/lib/store/server";

export const metadata: Metadata = { title: "Approvals" };

export default function ApprovalsPage() {
  return (
    <AccountShell>
      <PageHeader
        title="Approvals"
        description="Orders held by your organization's buying policies (spending limits, budgets) that are waiting for your decision. Open an order to approve or reject it."
      />
      <Suspense fallback={<PageSkeleton />}>
        <Pending />
      </Suspense>
    </AccountShell>
  );
}

async function Pending() {
  await requireViewer("/approvals");
  const { listUserOrders } = await gqlServer<{ listUserOrders: { list: OrderListItem[] | null } | null }>(ORDERS_QUERY, {
    page: 1,
    perPage: 50,
    pendingMyApproval: true,
  });
  const list = listUserOrders?.list ?? [];
  if (!list.length) return <EmptyState title="Nothing to approve">When an order exceeds a buying policy you approve, it appears here.</EmptyState>;
  return <OrdersTable orders={list} />;
}
