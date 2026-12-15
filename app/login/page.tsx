import type { Metadata } from "next";
import { Suspense } from "react";

import { CheckCircleIcon } from "@/components/store/icons";
import { Logo } from "@/components/store/Logo";

import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Sign in" };

const PERKS = ["Your contract prices and volume tiers", "Quick order by SKU, CSV or saved cart", "Quotes, approvals and order tracking", "Net terms checkout"];

export default function LoginPage() {
  return (
    <div className="container-store grid min-h-[70vh] items-center gap-10 py-12 md:grid-cols-2">
      <div className="hidden h-full flex-col justify-center rounded-2xl bg-brand-deep p-10 text-white md:flex">
        <Logo tone="light" />
        <h1 className="mt-10 font-display text-4xl font-medium leading-tight">
          Wholesale ordering for <span className="text-amber">your stores</span>
        </h1>
        <ul className="mt-8 space-y-3 text-brand-pale">
          {PERKS.map((p) => (
            <li key={p} className="flex items-center gap-3">
              <CheckCircleIcon size={18} className="text-amber" /> {p}
            </li>
          ))}
        </ul>
      </div>
      <div className="mx-auto w-full max-w-md">
        <p className="eyebrow text-brand-hover">Buyer portal</p>
        <h2 className="mb-2 mt-2 font-display text-3xl text-ink">Sign in</h2>
        <p className="mb-8 text-sm text-muted">Use the username or email your organization administrator created for you.</p>
        <Suspense fallback={null}>
          <LoginForm />
        </Suspense>
      </div>
    </div>
  );
}
