import type { Metadata } from "next";
import { Suspense } from "react";

import { AccountShell } from "@/components/store/account/AccountShell";
import { EmptyState, PageHeader, PageSkeleton } from "@/components/store/ui";
import { CART_QUERY, type B2BCart } from "@/lib/graphql/operations";
import { gqlOrNull, requireViewer } from "@/lib/store/server";

import { CartView } from "./CartView";

export const metadata: Metadata = { title: "Cart" };

export default function CartPage() {
  return (
    <AccountShell>
      <PageHeader title="Cart" description="Prices reflect your contract. Checkout opens VTEX's secure checkout with this cart." />
      <Suspense fallback={<PageSkeleton />}>
        <Cart />
      </Suspense>
    </AccountShell>
  );
}

async function Cart() {
  await requireViewer("/cart");
  const data = await gqlOrNull<{ cart: B2BCart | null }>(CART_QUERY);
  if (!data?.cart) {
    return (
      <EmptyState title="Your cart isn't available">
        Your account isn&apos;t linked to a buying contract yet, so prices and checkout are off. Ask your organization administrator or Tidewalk rep to
        add you to a buyer organization.
      </EmptyState>
    );
  }
  return <CartView initial={data.cart} />;
}
