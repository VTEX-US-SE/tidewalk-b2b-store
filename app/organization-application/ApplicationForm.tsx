"use client";

import Link from "next/link";
import { useState } from "react";

import { btn } from "@/components/store/ui";
import { gql } from "@/lib/graphql/client";
import { REGISTER_PROSPECT_MUTATION } from "@/lib/graphql/operations";

const FIELDS: { name: string; label: string; required?: boolean; half?: boolean; type?: string; autoComplete?: string; placeholder?: string }[] = [
  { name: "corporateName", label: "Company legal name", required: true, autoComplete: "organization" },
  { name: "tradeName", label: "Trade name (DBA)", autoComplete: "organization" },
  { name: "document", label: "EIN (tax ID)", required: true, half: true, placeholder: "12-3456789" },
  { name: "phone", label: "Phone", half: true, type: "tel", autoComplete: "tel" },
  { name: "firstName", label: "First name", required: true, half: true, autoComplete: "given-name" },
  { name: "lastName", label: "Last name", required: true, half: true, autoComplete: "family-name" },
  { name: "email", label: "Work email", required: true, type: "email", autoComplete: "email" },
  { name: "street", label: "Street", required: true, half: true, autoComplete: "address-line1" },
  { name: "number", label: "Number", required: true, half: true },
  { name: "complement", label: "Suite / unit", half: true, autoComplete: "address-line2" },
  { name: "city", label: "City", required: true, half: true, autoComplete: "address-level2" },
  { name: "state", label: "State", required: true, half: true, placeholder: "TX", autoComplete: "address-level1" },
  { name: "postalCode", label: "ZIP code", required: true, half: true, placeholder: "78701", autoComplete: "postal-code" },
];

const ERRORS: Record<string, string> = {
  ALREADY_REGISTERED: "An account with this email already exists. Sign in or contact your Tidewalk rep.",
  CONTRACT_FAILED: "We couldn't submit your application right now. Please try again in a few minutes.",
  // Store configuration problem (app key permissions): retrying will not help.
  NOT_AUTHORIZED: "Online applications are temporarily unavailable. Please contact your Tidewalk rep to apply.",
};

export function ApplicationForm() {
  const [busy, setBusy] = useState(false);
  const [invalid, setInvalid] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  if (done) {
    return (
      <div className="rounded-card border border-success/30 bg-success-bg p-8 text-center">
        <p className="font-display text-2xl text-ink">Application received</p>
        <p className="mx-auto mt-2 max-w-md text-sm text-body">
          Our sales team reviews new buyer accounts within 2 business days. You will receive an email with your sign-in details once your organization is approved.
        </p>
        <Link href="/" className={`${btn.primary} mt-6`}>
          Back to the store
        </Link>
      </div>
    );
  }

  return (
    <form
      noValidate
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={async (e) => {
        e.preventDefault();
        const input = Object.fromEntries(
          [...new FormData(e.currentTarget).entries()].map(([k, v]) => [k, String(v).trim() || null]),
        );
        setBusy(true);
        setError(null);
        setInvalid([]);
        try {
          const { registerProspect: r } = await gql<{
            registerProspect: { success: boolean; errorCode: string | null; invalidFields: string[] | null };
          }>(REGISTER_PROSPECT_MUTATION, { input });
          if (r.success) setDone(true);
          else if (r.errorCode === "VALIDATION") setInvalid(r.invalidFields ?? []);
          else setError(ERRORS[r.errorCode ?? ""] ?? "We couldn't submit your application. Please try again.");
        } catch {
          setError("We couldn't submit your application. Please try again.");
        } finally {
          setBusy(false);
        }
      }}
    >
      {FIELDS.map((f) => {
        const bad = invalid.includes(f.name);
        return (
          <div key={f.name} className={f.half ? "" : "sm:col-span-2"}>
            <label htmlFor={f.name} className="mb-1.5 block text-sm font-medium text-ink">
              {f.label} {f.required && <span className="text-danger">*</span>}
            </label>
            <input
              id={f.name}
              name={f.name}
              type={f.type ?? "text"}
              required={f.required}
              autoComplete={f.autoComplete}
              placeholder={f.placeholder}
              aria-invalid={bad}
              className={`h-11 w-full rounded-lg border px-3 text-sm focus:outline-none ${bad ? "border-danger bg-danger-bg" : "border-[#ccc] focus:border-brand"}`}
            />
            {bad && <p className="mt-1 text-xs text-danger">Check this field.</p>}
          </div>
        );
      })}
      {error && (
        <p role="alert" className="rounded-md bg-danger-bg px-3 py-2 text-sm text-danger sm:col-span-2">
          {error}
        </p>
      )}
      <div className="flex items-center justify-between gap-4 sm:col-span-2">
        <p className="text-xs text-muted">By applying you agree to be contacted by the Tidewalk sales team.</p>
        <button disabled={busy} className={btn.primary}>
          {busy ? "Submitting…" : "Submit application"}
        </button>
      </div>
    </form>
  );
}
