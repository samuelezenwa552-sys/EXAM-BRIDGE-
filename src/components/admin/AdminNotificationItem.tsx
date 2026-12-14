"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteAdminNotification, markAdminNotificationRead } from "@/lib/actions/admin/notifications";

type Notification = {
  id: string;
  title: string;
  body: string | null;
  read: boolean;
  created_at: string;
  action_url: string | null;
  event_key: string | null;
};

export default function AdminNotificationItem({ notification }: { notification: Notification }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [read, setRead] = useState(notification.read);
  const destination = notification.action_url?.startsWith("/") ? notification.action_url : "/admin/notifications";

  function markRead() {
    startTransition(async () => {
      const result = await markAdminNotificationRead(notification.id);
      if (result.success) {
        setRead(true);
        router.refresh();
      }
    });
  }

  function deleteNotification() {
    if (!window.confirm("Delete this notification? This cannot be undone.")) return;
    startTransition(async () => {
      const result = await deleteAdminNotification(notification.id);
      if (result.success) router.refresh();
    });
  }

  function openNotification() {
    startTransition(async () => {
      if (!read) {
        const result = await markAdminNotificationRead(notification.id);
        if (!result.success) return;
        setRead(true);
      }
      router.push(destination);
    });
  }

  return (
    <div className="rounded-xl p-2 transition hover:bg-emerald-50">
      <button type="button" onClick={openNotification} disabled={pending} className="block w-full text-left disabled:opacity-60">
        <span className="flex items-start justify-between gap-3">
          <span className="text-sm font-semibold text-slate-900">{notification.title}</span>
          {!read && <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-red-500" aria-label="Unread" />}
        </span>
        {notification.body && <span className="mt-1 block text-sm text-text-secondary">{notification.body}</span>}
        <span className="mt-1 block text-xs text-text-muted">{new Date(notification.created_at).toLocaleString()}</span>
        <span className="mt-2 block text-xs font-semibold text-emerald-800">{pending ? "Opening…" : "Open related page"}</span>
      </button>
      {!read && <button type="button" disabled={pending} onClick={markRead} className="mt-2 text-xs font-semibold text-slate-600 underline disabled:opacity-50">Mark as read without opening</button>}
      {read && <span className="mt-2 block text-xs font-medium text-emerald-700">Read</span>}
      <button type="button" disabled={pending} onClick={deleteNotification} className="mt-3 min-h-9 rounded-lg px-3 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">Delete notification</button>
    </div>
  );
}
