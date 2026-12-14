"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteOwnNotification, markOwnNotificationRead } from "@/lib/actions/notifications";

type Props = {
  notification: { id: string; title: string; body: string | null; read: boolean; created_at: string; action_url?: string | null };
  audience?: "student" | "agent" | "admin";
};

export default function NotificationRow({ notification, audience = "student" }: Props) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const router = useRouter();

  function markRead() {
    if (notification.read || pending) return;
    startTransition(async () => {
      const result = await markOwnNotificationRead(notification.id, audience);
      if (result?.error) setMessage(result.error);
      else router.refresh();
    });
  }

  function removeNotification() {
    if (pending || !window.confirm("Delete this notification from your inbox? This cannot be undone.")) return;
    startTransition(async () => {
      const result = await deleteOwnNotification(notification.id, audience);
      if (result?.error) setMessage(result.error);
      else router.refresh();
    });
  }

  return (
    <article className={`w-full min-w-0 rounded-2xl border p-4 transition-colors ${notification.read ? "border-slate-100 bg-white" : "border-emerald-200 bg-emerald-50/80"}`}>
      <button type="button" disabled={notification.read || pending} onClick={markRead}
        className="block w-full min-w-0 text-left disabled:cursor-default">
        <span className="flex min-w-0 items-start justify-between gap-3">
          <span className="min-w-0 break-words text-sm font-bold text-slate-900">{notification.title}</span>
          {!notification.read && <span aria-label="Unread" className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-red-600" />}
        </span>
        {notification.body && <span className="mt-1 block break-words text-sm leading-relaxed text-slate-700">{notification.body}</span>}
        <span className="mt-2 block text-xs text-slate-500">{new Date(notification.created_at).toLocaleString()}{!notification.read ? " · Tap to mark as read" : " · Read"}</span>
      </button>
      <div className="mt-3 flex items-center justify-between gap-3 border-t border-slate-100 pt-2">
        <span className="text-xs text-slate-500">{pending ? "Updating…" : ""}</span>
        <button type="button" disabled={pending} onClick={removeNotification}
          className="inline-flex min-h-9 items-center rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
          Delete
        </button>
      </div>
      {message && <p role="alert" className="mt-2 text-xs text-red-700">{message}</p>}
    </article>
  );
}
