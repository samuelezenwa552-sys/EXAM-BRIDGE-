"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { reviewBankChangeRequest } from "@/lib/actions/referral/admin";

export default function BankChangeReview({ requestId, status }: { requestId: string; status: string }) {
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  if (status !== "pending") return null;
  async function decide(decision: "approved" | "rejected") {
    if (busy || !window.confirm(decision === "approved" ? "Approve and activate these bank details?" : "Reject this bank-change request?")) return;
    setBusy(true);
    try {
      const result = await reviewBankChangeRequest(requestId, decision);
      if (result && "error" in result && result.error) window.alert(result.error);
      else router.refresh();
    } finally { setBusy(false); }
  }
  return <div className="flex gap-2 mt-2"><button disabled={busy} onClick={() => void decide("approved")} className="rounded-lg bg-primary px-3 py-2 text-xs text-white">Approve bank details</button><button disabled={busy} onClick={() => void decide("rejected")} className="rounded-lg border border-border px-3 py-2 text-xs">Reject request</button></div>;
}
