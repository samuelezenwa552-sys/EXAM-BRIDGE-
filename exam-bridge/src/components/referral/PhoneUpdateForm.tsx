"use client";
import { useState } from "react";
import { updateAgentPhone } from "@/lib/actions/referral/core";
export default function PhoneUpdateForm({ phone }: { phone: string }) {
  const [value, setValue] = useState(phone); const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);
  return <form className="mt-3 flex flex-wrap gap-2" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setMsg(""); const result = await updateAgentPhone(value); setMsg(result.error || (result.success ? "Phone number updated." : "Unable to update phone number.")); setBusy(false); }}>
    <input value={value} onChange={(e) => setValue(e.target.value)} required type="tel" className="min-w-0 flex-1 rounded-xl border border-border bg-surface p-3 text-sm" aria-label="Phone number" />
    <button disabled={busy} className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white">{busy ? "Saving…" : "Update phone"}</button>
    {msg && <p className="w-full text-sm">{msg}</p>}
  </form>;
}
