"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { btn } from "@/components/store/ui";
import { login } from "@/lib/graphql/client";

/** Only same-site relative paths are allowed as post-login destinations. */
function safeNext(raw: string | null) {
  return raw && raw.startsWith("/") && !raw.startsWith("//") ? raw : "/";
}

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        setBusy(true);
        setError(null);
        const res = await login(String(fd.get("login") ?? ""), String(fd.get("password") ?? ""));
        if (res.ok) {
          router.push(safeNext(params.get("next")));
          router.refresh();
        } else {
          setError(res.error);
          setBusy(false);
        }
      }}
    >
      <div>
        <label htmlFor="login" className="mb-1.5 block text-sm font-medium text-ink">
          Username or email
        </label>
        <input id="login" name="login" autoComplete="username" required className="h-12 w-full rounded-lg border border-[#ccc] px-3 text-sm focus:border-brand focus:outline-none" />
      </div>
      <div>
        <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-ink">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="h-12 w-full rounded-lg border border-[#ccc] px-3 text-sm focus:border-brand focus:outline-none"
        />
      </div>
      {error && (
        <p role="alert" className="rounded-md bg-danger-bg px-3 py-2 text-sm text-danger">
          {error}
        </p>
      )}
      <button disabled={busy} className={`${btn.primary} h-12 w-full`}>
        {busy ? "Signing in…" : "Sign in"}
      </button>
      <p className="text-center text-sm text-muted">
        No account yet?{" "}
        <Link href="/organization-application" className="font-medium text-brand hover:underline">
          Request to buy
        </Link>
      </p>
    </form>
  );
}
