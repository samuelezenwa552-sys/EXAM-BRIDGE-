"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";

/**
 * Keeps server-rendered dashboard data fresh. Realtime is primary; periodic,
 * focus and reconnect refreshes provide a fallback when a table is not in the
 * Supabase Realtime publication or a mobile connection is interrupted.
 */
export default function RealtimeRefresh() {
  const router = useRouter();
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let active = true;
    const refreshSoon = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => { if (active) router.refresh(); }, 350);
    };
    let channel: RealtimeChannel | null = null;
    let supabase: SupabaseClient | null = null;
    try {
      supabase = createClient();
      channel = supabase.channel("exambridge-platform-live")
        .on("postgres_changes", { event: "*", schema: "public", table: "*" }, refreshSoon)
        .subscribe();
    } catch {
      // The periodic refresh below remains available if realtime cannot initialise.
    }
    const interval = window.setInterval(refreshSoon, 60000);
    const onFocus = () => refreshSoon();
    const onVisible = () => { if (document.visibilityState === "visible") refreshSoon(); };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisible);
      if (channel && supabase) void supabase.removeChannel(channel);
    };
  }, [router]);
  return null;
}
