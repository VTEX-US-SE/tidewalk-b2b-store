"use client";

/** Skeleton shown while a capability page loads its data. */
export function PageSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-live="polite" className="animate-pulse space-y-4 py-6">
      <span className="sr-only">Loading {label}…</span>
      <div className="h-7 w-64 rounded bg-slate-200" />
      <div className="h-4 w-96 max-w-full rounded bg-slate-100" />
      <div className="grid gap-3 md:grid-cols-3">
        {[0, 1, 2].map((i) => <div key={i} className="h-28 rounded bg-slate-100" />)}
      </div>
      <div className="h-64 rounded bg-slate-100" />
    </div>
  );
}

/** Error boundary body for a capability page: says what failed and offers a retry. */
export function PageError({ label, error, reset }: { label: string; error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert" className="my-8 rounded border border-red-200 bg-red-50 p-4 text-sm text-red-900">
      <p className="font-semibold">{label} could not be loaded.</p>
      <p className="mt-1">The data source did not answer as expected. Your cart and orders are kept.{error.digest ? ` Reference: ${error.digest}.` : ""}</p>
      <button type="button" onClick={reset} className="mt-3 rounded-full bg-[#1A1A1E] px-5 py-2 text-white">Try again</button>
    </div>
  );
}
