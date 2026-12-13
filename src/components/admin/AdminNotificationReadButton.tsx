"use client";
import { useState } from "react";
import { markAdminNotificationRead } from "@/lib/actions/admin/notifications";
export default function AdminNotificationReadButton({ id }: { id: string }) {
  const [read, setRead] = useState(false);
  return <button type="button" onClick={async () => { const result = await markAdminNotificationRead(id); if (result.success) setRead(true); }} disabled={read} className="mt-2 text-[11px] font-semibold text-primary disabled:opacity-50">{read ? "Marked read" : "Mark as read"}</button>;
}
