import type { Metadata } from "next";
import { Suspense } from "react";

import { AccountShell } from "@/components/store/account/AccountShell";
import { PageHeader, PageSkeleton } from "@/components/store/ui";
import { CART_QUERY, type B2BCart } from "@/lib/graphql/operations";
import { gqlServer, requireViewer } from "@/lib/store/server";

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
  const { cart } = await gqlServer<{ cart: B2BCart }>(CART_QUERY);
  return <CartView initial={cart} />;
}
