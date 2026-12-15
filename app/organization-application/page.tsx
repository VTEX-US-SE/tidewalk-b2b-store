import type { Metadata } from "next";
import Link from "next/link";

import { Breadcrumb, Card } from "@/components/store/ui";

import { ApplicationForm } from "./ApplicationForm";

export const metadata: Metadata = { title: "Request to buy" };

const STEPS = [
  ["Apply", "Tell us about your company and stores."],
  ["Review", "Our sales team checks your details and assigns a rep."],
  ["Approval", "Your organization, price table and buyers are set up."],
  ["Order", "Sign in to see your prices and place orders on net terms."],
];

export default function OrganizationApplicationPage() {
  return (
    <div className="container-store pb-16">
      <Breadcrumb items={[{ label: "Request to buy" }]} />
      <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
        <Card className="p-6 md:p-8">
          <p className="eyebrow text-brand-hover">New wholesale account</p>
          <h1 className="mb-2 mt-2 font-display text-3xl text-ink">Request buyer access</h1>
          <p className="mb-8 text-sm text-muted">Supermarkets, grocery chains, neighborhood stores and franchisees across the US can apply.</p>
          <ApplicationForm />
        </Card>
        <div className="space-y-4">
          <Card className="p-6">
            <h2 className="font-display text-lg text-ink">How it works</h2>
            <ol className="mt-4 space-y-4">
              {STEPS.map(([t, d], i) => (
                <li key={t} className="flex gap-3">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand text-xs font-semibold text-white">{i + 1}</span>
                  <span>
                    <span className="block text-sm font-medium text-ink">{t}</span>
                    <span className="block text-xs text-muted">{d}</span>
                  </span>
                </li>
              ))}
            </ol>
          </Card>
          <div className="rounded-card bg-brand p-6 text-white">
            <p className="font-display text-lg">Already a buyer?</p>
            <p className="mt-1 text-sm text-brand-pale">Sign in to see your contract prices.</p>
            <Link href="/login" className="mt-4 inline-block rounded-lg bg-white px-4 py-2 text-sm font-medium text-brand">
              Sign in
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
