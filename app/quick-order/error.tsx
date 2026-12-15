"use client";
import { PageError } from "@/components/capability/States";

export default function ErrorBoundary({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <PageError label="Quick order" error={error} reset={reset} />;
}
