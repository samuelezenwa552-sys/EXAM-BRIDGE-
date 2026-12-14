"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { markAdminNotificationsRead } from "@/lib/actions/admin/notifications";

export default function MarkAdminNotificationsRead() {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const started = useRef(false);

  function markRead() {
    startTransition(async () => {
      const result = await markAdminNotificationsRead();
      if (result.success) {
        setMessage("Inbox viewed; new-notification indicator cleared.");
        window.dispatchEvent(new Event("focus"));
      } else {
        setMessage("Could not update notifications. Check database permissions.");
      }
    });
  }

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    markRead();
    // The inbox is the acknowledgement action: opening it marks current admin items read.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <div className="flex items-center justify-end">
    <button type="button" disabled={pending} onClick={markRead} className="rounded-lg border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-800 disabled:opacity-50">{pending ? "Updating…" : "Mark all as read"}</button>
    {message && <span role="status" className="ml-2 text-xs text-slate-500">{message}</span>}
  </div>;
}
