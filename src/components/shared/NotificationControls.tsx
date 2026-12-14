"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteOwnReadNotification, markOwnNotificationRead } from "@/lib/actions/notifications";

type Audience = "student" | "agent" | "admin";

export default function NotificationControls({
  id, audience, initiallyRead,
}: { id: string; audience: Audience; initiallyRead: boolean }) {
  const router = useRouter();
  const [read, setRead] = useState(initiallyRead);
  const [pending, startTransition] = useTransition();

  function markRead() {
    startTransition(async () => {
      const result = await markOwnNotificationRead(id, audience);
      if (result.success) { setRead(true); router.refresh(); }
    });
  }

  function remove() {
    if (!read || !window.confirm("Delete this read notification from your inbox?")) return;
    startTransition(async () => {
      const result = await deleteOwnReadNotification(id, audience);
      if (result.success) router.refresh();
    });
  }

  return (
    <div className="mt-3 flex flex-wrap items-center gap-3">
      {!read && <button type="button" disabled={pending} onClick={markRead} className="text-xs font-semibold text-primary disabled:opacity-50">Mark as read</button>}
      {read && <span className="text-[11px] font-medium text-emerald-700">Read</span>}
      {read && <button type="button" disabled={pending} onClick={remove} className="text-xs font-semibold text-red-600 disabled:opacity-50">Delete</button>}
    </div>
  );
}
