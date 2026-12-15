import type { Metadata } from "next";
import { Suspense } from "react";

import { AccountShell } from "@/components/store/account/AccountShell";
import { PageHeader, PageSkeleton } from "@/components/store/ui";
import { requireViewer } from "@/lib/store/server";

import { QuickOrderForm } from "./QuickOrderForm";

export const metadata: Metadata = { title: "Quick order" };

export default function QuickOrderPage() {
  return (
    <AccountShell>
      <PageHeader
        eyebrow="Bulk ordering"
        title="Quick order"
        description="Paste lines from a spreadsheet or upload a CSV. Separate SKU and quantity with a comma, tab or space."
      />
      <Suspense fallback={<PageSkeleton />}>
        <Guarded />
      </Suspense>
    </AccountShell>
  );
}

async function Guarded() {
  await requireViewer("/quick-order");
  return <QuickOrderForm />;
}
