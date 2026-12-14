"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getMyUnreadNotificationCount } from "@/lib/actions/notifications";

export default function LiveNotificationBell({ href, initialCount = 0, label = "Notifications" }: { href: string; initialCount?: number; label?: string }) {
  const [count, setCount] = useState(initialCount);
  useEffect(() => {
    let active = true;
    const update = async () => {
      const next = await getMyUnreadNotificationCount();
      if (active) setCount(next);
    };
    void update();
    const timer = window.setInterval(update, 30000);
    window.addEventListener("focus", update);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener("focus", update); };
  }, []);

  return <Link href={href} aria-label={`${label}${count ? `, ${count} unread` : ""}`} className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-emerald-800 hover:bg-emerald-50">
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg>
    {count > 0 && <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-red-600" aria-label="New notifications" />}
  </Link>;
}
