"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { markAdminEventNotificationsRead } from "@/lib/actions/admin/notifications";

const styles: Record<string, string> = {
  student_registered: "border-sky-200 bg-sky-50 hover:bg-sky-100",
  subscription_payment_submitted: "border-amber-200 bg-amber-50 hover:bg-amber-100",
  agent_bank_account_submitted: "border-violet-200 bg-violet-50 hover:bg-violet-100",
  agent_withdrawal_requested: "border-orange-200 bg-orange-50 hover:bg-orange-100",
  agent_application_submitted: "border-emerald-200 bg-emerald-50 hover:bg-emerald-100",
};

export default function AdminNotificationGroupLink({ eventKey, label, href, count }: { eventKey: string; label: string; href: string; count: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return <button type="button" disabled={busy} onClick={async () => {
    setBusy(true);
    await markAdminEventNotificationsRead(eventKey);
    router.push(href);
  }} className={`flex min-h-20 w-full items-center justify-between gap-3 rounded-2xl border p-4 text-left shadow-sm transition disabled:opacity-60 ${styles[eventKey] || "border-emerald-200 bg-emerald-50 hover:bg-emerald-100"}`}>
    <span className="text-sm font-semibold text-slate-900">{label}</span>
    <span className="min-w-9 rounded-full border border-amber-300 bg-amber-200 px-3 py-1 text-center text-xs font-black text-emerald-950">{count}</span>
  </button>;
}
