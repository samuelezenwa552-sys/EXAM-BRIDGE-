"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/actions/admin/guard";

export async function sendNotification(formData: FormData) {
  const auth = await requireAdmin();
  if (!auth.ok) return { success: false as const, error: auth.error };

  const title = String(formData.get("title") || "").trim();
  const body = String(formData.get("body") || "").trim();
  const audience = String(formData.get("audience") || "all");
  if (!title || !body) return { success: false as const, error: "Title and message are required" };
  if (!["all", "students", "agents", "active", "inactive"].includes(audience)) {
    return { success: false as const, error: "Choose a valid audience" };
  }

  const supabase = await createClient();
  const announcementKey = `announcement:${Date.now()}`;
  const rows: { student_id: string; title: string; body: string; read: boolean; audience: "student" | "agent"; action_url: string | null; event_key: string }[] = [];

  if (["all", "students", "active", "inactive"].includes(audience)) {
    let query = supabase.from("profiles").select("id").eq("role", "student");
    if (audience === "active") query = query.eq("status", "active");
    if (audience === "inactive") query = query.eq("status", "inactive");
    const { data, error } = await query;
    if (error) return { success: false as const, error: `Could not load student recipients: ${error.message}` };
    for (const profile of data || []) rows.push({ student_id: profile.id, title, body, read: false, audience: "student", action_url: null, event_key: announcementKey });
  }

  if (["all", "agents"].includes(audience)) {
    const { data, error } = await supabase.from("referral_profiles").select("user_id").eq("account_type", "agent").eq("status", "active");
    if (error) return { success: false as const, error: `Could not load agent recipients: ${error.message}` };
    for (const profile of data || []) rows.push({ student_id: profile.user_id, title, body, read: false, audience: "agent", action_url: null, event_key: announcementKey });
  }

  if (!rows.length) return { success: false as const, error: "No recipients found for that audience" };
  const { error } = await supabase.from("notifications").insert(rows);
  if (error) return { success: false as const, error: error.message };

  revalidatePath("/admin/notifications");
  revalidatePath("/admin/announcements");
  revalidatePath("/notifications");
  revalidatePath("/agent/notifications");
  return { success: true as const, count: rows.length };
}

export async function markAdminNotificationRead(id: string) {
  const auth = await requireAdmin();
  if (!auth.ok) return { success: false as const, error: auth.error };
  const supabase = await createClient();
  const { error } = await supabase.from("notifications").update({ read: true }).eq("id", id).eq("student_id", auth.userId).eq("audience", "admin");
  if (error) return { success: false as const, error: error.message };
  revalidatePath("/admin/notifications");
  return { success: true as const };
}
