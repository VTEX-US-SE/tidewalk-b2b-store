"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { btn } from "@/components/store/ui";
import { gql, GraphQLRequestError } from "@/lib/graphql/client";

const MUTATION = /* GraphQL */ `
  mutation ProcessAuthorization($data: IProcessOrderAuthorization!) {
    processOrderAuthorization(data: $data) { isPendingForOtherAuthorizer }
  }
`;

/** Approve / reject an order held by a buying policy (VTEX commercial authorization). */
export function ApprovalActions({ orderAuthorizationId, ruleId, dimensionId }: { orderAuthorizationId: string; ruleId: string; dimensionId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState<"approve" | "reject" | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function decide(approved: boolean) {
    if (!approved && !window.confirm("Reject this order? It will be canceled.")) return;
    setBusy(approved ? "approve" : "reject");
    setMsg(null);
    try {
      const { processOrderAuthorization } = await gql<{ processOrderAuthorization: { isPendingForOtherAuthorizer: boolean } }>(MUTATION, {
        data: { orderAuthorizationId, ruleId, dimensionId, approved },
      });
      setMsg({
        ok: true,
        text: approved
          ? processOrderAuthorization.isPendingForOtherAuthorizer
            ? "Approved. The order now waits for the next approver."
            : "Approved. The order moves on to fulfillment."
          : "Order rejected.",
      });
      router.refresh();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof GraphQLRequestError ? err.message : "Could not record your decision." });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-2">
      <button disabled={!!busy} onClick={() => decide(true)} className={`${btn.primary} w-full`}>
        {busy === "approve" ? "Approving…" : "Approve order"}
      </button>
      <button disabled={!!busy} onClick={() => decide(false)} className={`${btn.danger} w-full`}>
        {busy === "reject" ? "Rejecting…" : "Reject"}
      </button>
      {msg && <p className={`text-sm ${msg.ok ? "text-success" : "text-danger"}`}>{msg.text}</p>}
    </div>
  );
}
