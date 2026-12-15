"use client";
import { PageError } from "@/components/capability/States";

export default function ErrorBoundary({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <PageError label="Organization" error={error} reset={reset} />;
}
