"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { btn } from "@/components/store/ui";
import { gql, GraphQLRequestError } from "@/lib/graphql/client";
import {
  ADD_QUOTE_COMMENT_MUTATION,
  CONVERT_QUOTE_MUTATION,
  DECLINE_QUOTE_MUTATION,
  RETRACT_QUOTE_MUTATION,
  SUBMIT_QUOTE_MUTATION,
} from "@/lib/graphql/operations";

interface Perms {
  canSubmit: boolean;
  canRetract: boolean;
  canDecline: boolean;
  canConvert: boolean;
}

export function QuoteActions({ id, perms }: { id: string; perms: Perms }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(key: string, fn: () => Promise<void>) {
    setBusy(key);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(err instanceof GraphQLRequestError ? err.message : "Action failed.");
    } finally {
      setBusy(null);
    }
  }

  const simple = (key: string, doc: string) => run(key, async () => {
    await gql(doc, { id });
    router.refresh();
  });

  return (
    <div className="space-y-2">
      {perms.canConvert && (
        <button
          disabled={!!busy}
          className={`${btn.primary} w-full`}
          onClick={() =>
            run("convert", async () => {
              if (!window.confirm("Accept this quote and open checkout with the negotiated prices?")) return;
              const { convertQuoteToCart } = await gql<{ convertQuoteToCart: { checkoutUrl: string } }>(CONVERT_QUOTE_MUTATION, { id });
              window.location.href = convertQuoteToCart.checkoutUrl;
            })
          }
        >
          {busy === "convert" ? "Opening checkout…" : "Accept and check out"}
        </button>
      )}
      {perms.canSubmit && (
        <button disabled={!!busy} className={`${btn.primary} w-full`} onClick={() => simple("submit", SUBMIT_QUOTE_MUTATION)}>
          {busy === "submit" ? "Sending…" : "Send to sales rep"}
        </button>
      )}
      {perms.canRetract && (
        <button disabled={!!busy} className={`${btn.secondary} w-full`} onClick={() => simple("retract", RETRACT_QUOTE_MUTATION)}>
          Back to draft (edit)
        </button>
      )}
      {perms.canDecline && (
        <button
          disabled={!!busy}
          className={`${btn.danger} w-full`}
          onClick={() =>
            run("decline", async () => {
              const reason = window.prompt("Why are you declining this quote?");
              if (!reason) return;
              await gql(DECLINE_QUOTE_MUTATION, { id, reason });
              router.refresh();
            })
          }
        >
          Decline quote
        </button>
      )}
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  );
}

export function CommentForm({ id }: { id: string }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="mt-4 flex gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!text.trim()) return;
        setBusy(true);
        try {
          await gql(ADD_QUOTE_COMMENT_MUTATION, { id, content: text });
          setText("");
          router.refresh();
        } finally {
          setBusy(false);
        }
      }}
    >
      <input
        aria-label="Message to your sales rep"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Write a message to your sales rep"
        className="h-10 flex-1 rounded-md border border-[#ccc] px-3 text-sm focus:border-brand focus:outline-none"
      />
      <button disabled={busy} className={btn.primary}>
        Send
      </button>
    </form>
  );
}
