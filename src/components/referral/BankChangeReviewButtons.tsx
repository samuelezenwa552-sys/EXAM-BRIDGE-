"use client";

import { useState, useTransition } from "react";
import { reviewBankChangeRequest } from "@/lib/actions/referral/admin";

export default function BankChangeReviewButtons({ requestId }: { requestId: string }) {
  const [busy, start] = useTransition();
  const [message, setMessage] = useState("");
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <button type="button" disabled={busy} onClick={() => start(async () => {
        const result = await reviewBankChangeRequest(requestId, "approved");
        setMessage(result.error || "Bank details approved and activated.");
        if (!result.error) window.location.reload();
      })} className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-white">Approve bank details</button>
      <button type="button" disabled={busy} onClick={() => start(async () => {
        const result = await reviewBankChangeRequest(requestId, "rejected");
        setMessage(result.error || "Bank request rejected.");
        if (!result.error) window.location.reload();
      })} className="rounded-lg border border-border px-3 py-2 text-xs font-semibold">Reject</button>
      {message && <span className="text-xs text-text-secondary">{message}</span>}
    </div>
  );
}
