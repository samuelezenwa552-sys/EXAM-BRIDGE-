"use server";

import { createClient } from "@/lib/supabase/server";

export async function getAgentUnreadNotificationCount(): Promise<number> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return 0;
    const { count, error } = await supabase.from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("student_id", user.id).eq("audience", "agent").eq("read", false);
    if (error) {
      console.error("Agent unread notification count failed:", error.message);
      return 0;
    }
    return count || 0;
  } catch (error) {
    console.error("Agent unread notification count failed:", error);
    return 0;
  }
}
