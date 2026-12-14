"use client";
import { useState } from "react";
import { requestBankDetailChange } from "@/lib/actions/referral/core";

export default function BankChangeForm() {
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setMsg("");
    const form = e.currentTarget; const data = new FormData(form);
    const result = await requestBankDetailChange({
      bankName: String(data.get("bank") || ""),
      accountName: String(data.get("name") || ""),
      accountNumber: String(data.get("number") || ""),
    });
    setMsg(result.error || (result.success ? (result.notificationWarning || "Bank account submitted. It will remain pending until the admin verifies and approves it.") : "Unable to submit request."));
    setBusy(false); if (result.success) form.reset();
  }
  return <form onSubmit={submit} className="mt-3 grid gap-3 sm:grid-cols-2">
    <input name="bank" required placeholder="Bank name" className="rounded-xl border border-border bg-surface p-3 text-sm" />
    <input name="name" required placeholder="Account name" className="rounded-xl border border-border bg-surface p-3 text-sm" />
    <input name="number" required inputMode="numeric" pattern="[0-9]{10}" maxLength={10} placeholder="10-digit account number" className="rounded-xl border border-border bg-surface p-3 text-sm" />
    <button disabled={busy} className="rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white">{busy ? "Submitting…" : "Submit bank account for verification"}</button>
    {msg && <p className="text-sm sm:col-span-2">{msg}</p>}
  </form>;
}
