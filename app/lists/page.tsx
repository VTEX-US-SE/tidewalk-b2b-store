import type { Metadata } from "next";
import { Suspense } from "react";

import { AccountShell } from "@/components/store/account/AccountShell";
import { PageHeader, PageSkeleton } from "@/components/store/ui";
import { SAVED_CARTS_QUERY, type B2BSavedCart } from "@/lib/graphql/operations";
import { gqlServer, requireViewer } from "@/lib/store/server";

import { SavedCarts } from "./SavedCarts";

export const metadata: Metadata = { title: "Saved carts" };

export default function ListsPage() {
  return (
    <AccountShell>
      <PageHeader
        title="Saved carts"
        description="Reorder templates for your stores. Private carts are only yours; shared carts are visible to everyone in your organization."
      />
      <Suspense fallback={<PageSkeleton />}>
        <Lists />
      </Suspense>
    </AccountShell>
  );
}

async function Lists() {
  await requireViewer("/lists");
  const { savedCarts } = await gqlServer<{ savedCarts: B2BSavedCart[] }>(SAVED_CARTS_QUERY);
  return <SavedCarts initial={savedCarts} />;
}
