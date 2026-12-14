"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { markOwnNotificationRead } from "@/lib/actions/notifications";

type Props = { notification: { id: string; title: string; body: string | null; read: boolean; created_at: string; action_url?: string | null }; audience?: "student" | "agent" };
export default function NotificationRow({ notification, audience = "student" }: Props) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  return <button type="button" disabled={notification.read || pending} onClick={() => startTransition(async () => { await markOwnNotificationRead(notification.id, audience); router.refresh(); })} className={`w-full rounded-2xl border p-4 text-left transition-colors ${notification.read ? "border-slate-100 bg-white opacity-75" : "border-emerald-200 bg-emerald-50/80 hover:bg-emerald-50"}`}>
    <span className="flex items-start justify-between gap-3"><span className="text-sm font-bold text-slate-900">{notification.title}</span>{!notification.read && <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-red-600" />}</span>
    {notification.body && <span className="mt-1 block text-sm leading-relaxed text-slate-700">{notification.body}</span>}
    <span className="mt-2 block text-xs text-slate-500">{new Date(notification.created_at).toLocaleString()}{!notification.read ? " · Tap to mark as read" : " · Read"}</span>
  </button>;
}
