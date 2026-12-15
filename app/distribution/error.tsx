"use client";
import { PageError } from "@/components/capability/States";

export default function ErrorBoundary({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <PageError label="Distribution centers" error={error} reset={reset} />;
}
