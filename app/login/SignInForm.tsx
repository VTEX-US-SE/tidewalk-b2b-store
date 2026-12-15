"use client";
import { useActionState } from "react";
import { signIn, type SignInState } from "@/app/actions";

export function SignInForm() {
  const [state, action, pending] = useActionState<SignInState, FormData>(signIn, {});
  return (
    <form action={action} className="mt-6 space-y-4" noValidate>
      <div>
        <label htmlFor="email" className="block text-sm font-semibold text-[#1A1A1E]">Email</label>
        <input id="email" name="email" type="email" autoComplete="username" required defaultValue={state.email}
          aria-invalid={Boolean(state.error)} aria-describedby={state.error ? "signin-error" : undefined}
          className="mt-1 w-full border border-[#D2D2D2] px-3 py-2.5 text-sm focus:border-[#1A1A1E] focus:outline-none" placeholder="casey.morgan@freshway.example.com" />
      </div>
      <div>
        <label htmlFor="password" className="block text-sm font-semibold text-[#1A1A1E]">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password"
          className="mt-1 w-full border border-[#D2D2D2] px-3 py-2.5 text-sm focus:border-[#1A1A1E] focus:outline-none" />
      </div>
      {state.error ? <p id="signin-error" role="alert" className="text-sm text-[#FB373C]">{state.error}</p> : null}
      <button disabled={pending} className="w-full rounded-full bg-[#1A1A1E] py-3 text-sm font-semibold text-white disabled:opacity-60">
        {pending ? "Signing in…" : "Sign in"}
      </button>
      <p className="text-xs text-[#8E8E8E]">Demo store: the email picks a demo account; passwords are not checked.</p>
    </form>
  );
}
