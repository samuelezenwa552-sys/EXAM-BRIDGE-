"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getAdminUnreadNotificationCount } from "@/lib/actions/admin/notifications";
export default function AdminNotificationBell() {
  const [count, setCount] = useState(0);
  useEffect(() => { let active = true; getAdminUnreadNotificationCount().then((n) => { if (active) setCount(n); }); const refresh = () => getAdminUnreadNotificationCount().then((n) => { if (active) setCount(n); }); window.addEventListener("focus", refresh); return () => { active = false; window.removeEventListener("focus", refresh); }; }, []);
  return <Link href="/admin/notifications" aria-label={`Notifications${count ? `, ${count} unread` : ""}`} className="relative flex h-10 w-10 items-center justify-center rounded-full text-emerald-800 hover:bg-emerald-50"><svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8"><path strokeLinecap="round" strokeLinejoin="round" d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>{count > 0 && <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-red-600" />}</Link>;
}
