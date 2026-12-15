import Link from "next/link";
import { Suspense } from "react";

import { searchProducts, type Sort } from "@/lib/store/catalog";
import { hasAuthCookie } from "@/lib/store/server";

import { ProductRow } from "../ProductCard";
import { Breadcrumb, EmptyState, Skeleton, btn } from "../ui";
import { Filters } from "./Filters";
import { SortSelect } from "./SortSelect";

const SORTS: Sort[] = ["score_desc", "price_asc", "price_desc", "orders_desc", "name_asc", "name_desc", "release_desc", "discount_desc"];
const PAGE_SIZE = 24;

export interface ListingProps {
  title: string;
  crumbs: { label: string; href?: string }[];
  categoryPath?: string[];
  term?: string;
  searchParams: Record<string, string | string[] | undefined>;
  basePath: string;
}

/** PLP in the reference layout: breadcrumb, filters sidebar, results count + sort, list rows, load more. */
export async function Listing({ title, crumbs, categoryPath, term, searchParams, basePath }: ListingProps) {
  const sort = SORTS.includes(searchParams.sort as Sort) ? (searchParams.sort as Sort) : "score_desc";
  const page = Math.max(1, Number(searchParams.page) || 1);
  const f = searchParams.f;
  const facets = (Array.isArray(f) ? f : f ? [f] : [])
    .map((t) => t.split(":"))
    .filter((x) => x.length === 2 && /^[\w-]+$/.test(x[0]))
    .map(([key, value]) => ({ key, value }));
  // "Load more": fetch pages 1..page in one request.
  const result = await searchProducts({ categoryPath, term, facets, sort, first: PAGE_SIZE * page });
  const loggedIn = await hasAuthCookie();
  const hiddenKeys = (categoryPath ?? []).map((_, i) => `category-${i + 1}`);
  const more = new URLSearchParams();
  for (const [k, v] of Object.entries(searchParams)) for (const x of Array.isArray(v) ? v : v ? [v] : []) if (k !== "page") more.append(k, x);
  more.set("page", String(page + 1));

  return (
    <div className="bg-white">
      <div className="container-store pb-16">
        <Breadcrumb items={crumbs} />
        <h1 className="mb-6 font-display text-3xl font-medium text-ink">{title}</h1>
        <div className="grid gap-10 md:grid-cols-[240px_1fr]">
          <Suspense fallback={<Skeleton className="h-96" />}>
            <Filters facets={result.facets} hiddenKeys={hiddenKeys} />
          </Suspense>
          <div>
            <div className="flex items-center justify-between border-b border-line pb-3">
              <p className="text-sm text-muted">
                {result.total} {result.total === 1 ? "result" : "results"}
              </p>
              <Suspense fallback={null}>
                <SortSelect value={sort} />
              </Suspense>
            </div>
            {result.products.length === 0 ? (
              <div className="mt-6">
                <EmptyState title="No products found" action={<Link href="/search" className={btn.secondary}>Browse all products</Link>}>
                  Try removing a filter or searching for a different SKU or product name.
                </EmptyState>
              </div>
            ) : (
              <>
                {result.products.map((p) => (
                  <ProductRow key={p.productId} p={p} loggedIn={loggedIn} />
                ))}
                {result.hasNextPage && (
                  <div className="mt-10 text-center">
                    <Link href={`${basePath}?${more.toString()}`} scroll={false} className={btn.secondary}>
                      Load more products
                    </Link>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function ListingSkeleton() {
  return (
    <div className="container-store py-8">
      <Skeleton className="mb-6 h-9 w-56" />
      <div className="grid gap-10 md:grid-cols-[240px_1fr]">
        <Skeleton className="h-96" />
        <div className="space-y-4">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      </div>
    </div>
  );
}
