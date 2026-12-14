import { createClient } from "@/lib/supabase/server";
import { getMyNotificationAudiences } from "@/lib/data/notification-audiences";

export async function listNotificationsForStudent(studentId: string) {
  try {
    const audiences = await getMyNotificationAudiences();
    if (!audiences.includes("student")) return [];
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("notifications")
      .select("*")
      .eq("student_id", studentId)
      .in("audience", audiences.filter((a) => a === "student" || a === "agent"))
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) { console.error("Student notifications failed:", error.message); return []; }
    return data || [];
  } catch (error) {
    console.error("Student notifications failed:", error);
    return [];
  }
}

export async function markNotificationRead(id: string) {
  try {
    const supabase = await createClient();
    await supabase.from("notifications").update({ read: true }).eq("id", id);
  } catch { /* ignore */ }
}
