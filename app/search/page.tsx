import type { Metadata } from "next";
import { Suspense } from "react";

import { Listing, ListingSkeleton } from "@/components/store/plp/Listing";

export const metadata: Metadata = { title: "Search" };

type Search = Record<string, string | string[] | undefined>;

export default function SearchPage({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <Suspense fallback={<ListingSkeleton />}>
      <Results searchParams={searchParams} />
    </Suspense>
  );
}

async function Results({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const term = (Array.isArray(sp.q) ? sp.q[0] : sp.q ?? "").trim().slice(0, 100);
  return (
    <Listing
      title={term ? `Results for “${term}”` : "All products"}
      crumbs={[{ label: term ? "Search" : "All products" }]}
      term={term}
      searchParams={sp}
      basePath="/search"
    />
  );
}
