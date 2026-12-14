"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Card from "@/components/ui/Card";
import AdminNotificationItem from "@/components/admin/AdminNotificationItem";
import { deleteAdminNotifications } from "@/lib/actions/admin/notifications";

type Item = { id: string; title: string; body: string | null; read: boolean; created_at: string; action_url: string | null; event_key: string | null };

export default function AdminNotificationManager({ notifications }: { notifications: Item[] }) {
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();
  const allSelected = notifications.length > 0 && selected.length === notifications.length;
  const selectedSet = useMemo(() => new Set(selected), [selected]);

  function toggle(id: string) {
    setSelected((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }
  function selectAll(checked: boolean) {
    setSelected(checked ? notifications.map((item) => item.id) : []);
  }
  function remove(ids?: string[]) {
    const message = ids ? `Delete ${ids.length} selected notification(s)? This cannot be undone.` : "Delete every notification in this admin inbox? This cannot be undone.";
    if (!window.confirm(message)) return;
    startTransition(async () => {
      const result = await deleteAdminNotifications(ids);
      if (!result.success) {
        window.alert(result.error || "Notifications could not be deleted.");
        return;
      }
      setSelected([]);
      router.refresh();
    });
  }

  return <section className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="font-heading text-lg font-bold">All notifications</h2>
      {notifications.length > 0 && <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
        <input type="checkbox" checked={allSelected} onChange={(event) => selectAll(event.target.checked)} className="h-5 w-5 accent-emerald-700" />
        Select all
      </label>}
    </div>
    {notifications.length > 0 && <div className="flex flex-wrap items-center gap-2">
      <button type="button" disabled={!selected.length || pending} onClick={() => remove(selected)} className="min-h-10 rounded-xl bg-emerald-800 px-4 text-sm font-semibold text-white disabled:opacity-40">Delete selected ({selected.length})</button>
      <button type="button" disabled={pending} onClick={() => remove()} className="min-h-10 rounded-xl border border-red-200 bg-red-50 px-4 text-sm font-semibold text-red-700 disabled:opacity-40">Delete all</button>
      {pending && <span className="text-xs text-text-muted">Updating inbox…</span>}
    </div>}
    {notifications.length === 0 ? <p className="py-6 text-center text-sm text-text-muted">No admin notifications yet.</p> :
      notifications.map((item) => <Card key={item.id} padding="sm">
        <div className="flex items-start gap-3">
          <input aria-label={`Select ${item.title}`} type="checkbox" checked={selectedSet.has(item.id)} onChange={() => toggle(item.id)} className="mt-3 h-5 w-5 shrink-0 accent-emerald-700" />
          <div className="min-w-0 flex-1"><AdminNotificationItem notification={item} /></div>
        </div>
      </Card>)}
  </section>;
}
