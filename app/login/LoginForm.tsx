"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";

import { btn } from "@/components/store/ui";
import { identify, login, resetPassword, sendAccessCode, switchContract, type AuthResponse } from "@/lib/graphql/client";

// Buyer Portal sign-in (VTEX Authenticator):
//   1. username/email -> signin tells us the next step
//   2a. PasswordLogIn  -> password
//   2b. CreatePassword -> VTEX emailed a code: code + new password (also used by "Forgot password?")
//   3. organization picker when the buyer's unit has several contracts

type Step = "identify" | "password" | "newPassword" | "contract";
interface Contract {
  id: string;
  name: string;
}

/** Only same-site relative paths are allowed as post-login destinations. */
function safeNext(raw: string | null) {
  return raw && raw.startsWith("/") && !raw.startsWith("//") ? raw : "/";
}

const input = "h-12 w-full rounded-lg border border-[#ccc] px-3 text-sm focus:border-brand focus:outline-none";

function Field({ id, label, children, aside }: { id: string; label: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between">
        <label htmlFor={id} className="text-sm font-medium text-ink">
          {label}
        </label>
        {aside}
      </div>
      {children}
    </div>
  );
}

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const forgotFirst = params.get("mode") === "forgot";
  const [step, setStep] = useState<Step>("identify");
  const [reset, setReset] = useState(forgotFirst);
  const [user, setUser] = useState("");
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const go = (s: Step) => {
    setStep(s);
    setError(null);
  };

  const finish = async () => {
    // Several contracts on the buyer's unit: let them pick the organization to buy for.
    const res = await fetch("/api/auth/contract", { credentials: "same-origin" }).catch(() => null);
    const data = res?.ok ? ((await res.json()) as { current: string | null; contracts: Contract[] }) : null;
    if (data && (data.contracts.length > 1 || (!data.current && data.contracts.length === 1))) {
      if (data.contracts.length === 1) {
        await switchContract(data.contracts[0].id);
      } else {
        setContracts(data.contracts);
        setBusy(false);
        return go("contract");
      }
    }
    router.push(safeNext(params.get("next")));
    router.refresh();
  };

  async function run(fn: () => Promise<AuthResponse>, onOk: (r: AuthResponse) => void | Promise<void>) {
    setBusy(true);
    setError(null);
    setNotice(null);
    const res = await fn();
    if (res.ok) {
      await onOk(res);
      setBusy(false);
      return;
    }
    setError(res.error ?? "Something went wrong.");
    if (res.code === "NO_FLOW" || res.code === "EXPIRED") setStep("identify");
    setBusy(false);
  }

  const emailCode = (why: "reset" | "resend") =>
    run(
      () => sendAccessCode(user.trim()),
      (r) => {
        setReset(true);
        go("newPassword");
        setNotice(`${why === "resend" ? "New code sent" : "We sent a code"} to ${r.maskedEmail ?? "the email on your account"}. It expires in about 5 minutes.`);
      },
    );

  const onIdentify = (e: FormEvent) => {
    e.preventDefault();
    if (!user.trim()) return setError("Enter your username or email.");
    if (reset) return emailCode("reset");
    run(
      () => identify(user.trim()),
      (r) => {
        if (r.nextStep === "CreatePassword") {
          setReset(false);
          go("newPassword");
          setNotice(`First access: we sent a code to ${r.maskedEmail ?? "the email on your account"} so you can create your password.`);
        } else {
          go("password");
        }
      },
    );
  };

  const messages = (
    <>
      {notice && (
        <p role="status" className="rounded-md bg-success-bg px-3 py-2 text-sm text-success">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-md bg-danger-bg px-3 py-2 text-sm text-danger">
          {error}
        </p>
      )}
    </>
  );

  const who = (
    <div className="flex items-center justify-between rounded-lg bg-panel px-3 py-2.5 text-sm">
      <span className="truncate text-ink">{user}</span>
      <button
        type="button"
        onClick={() => {
          setNotice(null);
          go("identify");
        }}
        className="shrink-0 text-xs font-medium text-brand hover:underline"
      >
        Change
      </button>
    </div>
  );

  let body: ReactNode;
  if (step === "identify") {
    body = (
      <form className="space-y-4" onSubmit={onIdentify}>
        {reset && <p className="text-sm text-muted">Enter your username or email and we&apos;ll email you a code to set a new password.</p>}
        <Field id="login" label="Username or email">
          <input id="login" name="login" autoComplete="username" required autoFocus value={user} onChange={(e) => setUser(e.target.value)} className={input} />
        </Field>
        {messages}
        <button disabled={busy} className={`${btn.primary} h-12 w-full`}>
          {busy ? "Please wait…" : reset ? "Send code" : "Continue"}
        </button>
        {reset && (
          <button type="button" onClick={() => setReset(false)} className="w-full text-center text-sm font-medium text-brand hover:underline">
            Back to sign in
          </button>
        )}
      </form>
    );
  } else if (step === "password") {
    body = (
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => login(user.trim(), String(new FormData(e.currentTarget).get("password") ?? "")), finish);
        }}
      >
        {who}
        <Field
          id="password"
          label="Password"
          aside={
            <button type="button" onClick={() => emailCode("reset")} disabled={busy} className="text-xs font-medium text-brand hover:underline">
              Forgot password?
            </button>
          }
        >
          <input id="password" name="password" type="password" autoComplete="current-password" required autoFocus className={input} />
        </Field>
        {messages}
        <button disabled={busy} className={`${btn.primary} h-12 w-full`}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
    );
  } else if (step === "newPassword") {
    body = (
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          const pw = String(fd.get("newPassword") ?? "");
          if (pw !== String(fd.get("confirmPassword") ?? "")) return setError("The passwords don't match.");
          if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/.test(pw)) {
            return setError("Use at least 8 characters with upper and lower case letters and a number.");
          }
          run(() => resetPassword(String(fd.get("code") ?? ""), pw), finish);
        }}
      >
        {who}
        <p className="text-sm text-muted">{reset ? "Set a new password with the code we emailed you." : "Create your password with the code we emailed you."}</p>
        <Field
          id="code"
          label="Code"
          aside={
            <button type="button" onClick={() => emailCode("resend")} disabled={busy} className="text-xs font-medium text-brand hover:underline">
              Resend code
            </button>
          }
        >
          <input
            id="code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            required
            maxLength={12}
            autoFocus
            className={`${input} text-center font-mono text-lg tracking-[0.4em]`}
          />
        </Field>
        <Field id="newPassword" label="New password">
          <input id="newPassword" name="newPassword" type="password" autoComplete="new-password" required minLength={8} className={input} />
        </Field>
        <p className="-mt-2 text-xs text-muted">At least 8 characters, with upper and lower case letters and a number.</p>
        <Field id="confirmPassword" label="Confirm new password">
          <input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" required minLength={8} className={input} />
        </Field>
        {messages}
        <button disabled={busy} className={`${btn.primary} h-12 w-full`}>
          {busy ? "Please wait…" : "Save password and sign in"}
        </button>
      </form>
    );
  } else {
    body = (
      <div className="space-y-3">
        <p className="text-sm text-muted">You buy for more than one organization. Which one are you buying for now?</p>
        <ul className="space-y-2">
          {contracts.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  run(
                    () => switchContract(c.id),
                    () => {
                      router.push(safeNext(params.get("next")));
                      router.refresh();
                    },
                  )
                }
                className="w-full rounded-lg border border-line px-4 py-3 text-left text-sm font-medium text-ink hover:border-brand hover:bg-brand-tint"
              >
                {c.name}
              </button>
            </li>
          ))}
        </ul>
        {messages}
      </div>
    );
  }

  return (
    <div>
      {body}
      {step !== "contract" && (
        <p className="mt-6 text-center text-sm text-muted">
          No account yet?{" "}
          <Link href="/organization-application" className="font-medium text-brand hover:underline">
            Request to buy
          </Link>
        </p>
      )}
    </div>
  );
}
