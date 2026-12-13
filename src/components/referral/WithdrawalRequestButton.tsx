"use client";

import { useState } from "react";
import { requestWithdrawal } from "@/lib/actions/referral/core";

export default function WithdrawalRequestButton({ available, hasOpenRequest = false }: { available: number; hasOpenRequest?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  async function submit() {
    setBusy(true); setMsg("");
    try {
      const r = await requestWithdrawal();
      setMsg(r.error || "Withdrawal request submitted. It is now awaiting administrator processing.");
    } finally { setBusy(false); }
  }
  return <div>
    <button disabled={busy || available <= 0 || hasOpenRequest} onClick={submit} className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
      {busy ? "Submitting…" : hasOpenRequest ? "Withdrawal request pending" : "Request withdrawal"}
    </button>
    {msg && <p className="mt-2 text-sm text-text-secondary">{msg}</p>}
  </div>;
}
