"use client";

import Link from "next/link";

import { btn } from "@/components/store/ui";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="container-store py-20 text-center">
      <p className="eyebrow text-brand-hover">Something went wrong</p>
      <h1 className="mt-2 font-display text-3xl text-ink">We couldn&apos;t load this page</h1>
      <p className="mx-auto mt-3 max-w-md text-sm text-muted">Please try again. If it keeps happening, contact your Tidewalk rep{error.digest ? ` and mention code ${error.digest}` : ""}.</p>
      <div className="mt-6 flex justify-center gap-2">
        <button onClick={reset} className={btn.primary}>
          Try again
        </button>
        <Link href="/" className={btn.secondary}>
          Go to home
        </Link>
      </div>
    </div>
  );
}
