"use server";

import { createClient } from "@/lib/supabase/server";
import { getMyNotificationAudiences } from "@/lib/data/notification-audiences";

export async function getAgentUnreadNotificationCount(): Promise<number> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return 0;
    const audiences = await getMyNotificationAudiences();
    if (!audiences.includes("agent")) return 0;
    const visibleAudiences = audiences.filter((a) => a === "student" || a === "agent");
    const { count, error } = await supabase.from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("student_id", user.id).in("audience", visibleAudiences).eq("read", false);
    if (error) { console.error("Agent unread notification count failed:", error.message); return 0; }
    return count || 0;
  } catch (error) {
    console.error("Agent unread notification count failed:", error);
    return 0;
  }
}
