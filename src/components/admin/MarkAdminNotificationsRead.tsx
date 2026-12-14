"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { markAdminNotificationsRead } from "@/lib/actions/admin/notifications";

export default function MarkAdminNotificationsRead() {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const router = useRouter();
  return <div className="flex items-center justify-end">
    <button type="button" disabled={pending} onClick={() => startTransition(async () => {
      const result = await markAdminNotificationsRead();
      setMessage(result.success ? "All notifications marked as read." : "Could not update notifications. Check the database migration and permissions.");
      router.refresh();
    })} className="rounded-lg border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-800 disabled:opacity-50">{pending ? "Updating…" : "Mark all as read"}</button>
    {message && <span className="ml-2 text-xs text-slate-500">{message}</span>}
  </div>;
}
