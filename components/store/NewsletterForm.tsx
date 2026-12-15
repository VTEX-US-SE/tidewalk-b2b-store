"use client";

import { useState } from "react";

import { gql } from "@/lib/graphql/client";

/** FastStore native `subscribeToNewsletter` (VTEX Master Data NL entity). */
export function NewsletterForm() {
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  return (
    <form
      className="mt-4 flex gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        const email = String(new FormData(e.currentTarget).get("email") ?? "").trim();
        if (!email) return;
        setState("busy");
        try {
          await gql(`mutation Subscribe($data: IPersonNewsletter!) { subscribeToNewsletter(data: $data) { id } }`, {
            data: { name: email.split("@")[0], email },
          });
          setState("done");
        } catch {
          setState("error");
        }
      }}
    >
      {state === "done" ? (
        <p role="status" className="text-sm text-amber">
          Thanks, you are subscribed.
        </p>
      ) : (
        <>
          <label htmlFor="nl-email" className="sr-only">
            Email
          </label>
          <input
            id="nl-email"
            name="email"
            type="email"
            required
            placeholder="Your work email"
            className="h-10 min-w-0 flex-1 rounded-md border border-white/20 bg-white px-3 text-sm text-ink placeholder:text-subtle"
          />
          <button disabled={state === "busy"} className="h-10 rounded-md bg-amber px-4 text-sm font-semibold text-brand-deep hover:bg-amber-dark">
            {state === "busy" ? "…" : "Submit"}
          </button>
          {state === "error" && <span className="sr-only">Subscription failed</span>}
        </>
      )}
    </form>
  );
}
