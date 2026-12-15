"use client";
import { PageError } from "@/components/capability/States";

export default function ErrorBoundary({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <PageError label="Saved carts and lists" error={error} reset={reset} />;
}
