"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/actions/admin/guard";

export async function getAdminUnreadNotificationCount() {
  const auth = await requireAdmin();
  if (!auth.ok) return 0;
  const db = await createClient();
  const { count } = await db.from("notifications").select("id", { count: "exact", head: true }).eq("student_id", auth.userId).eq("audience", "admin").eq("read", false);
  return count || 0;
}


export async function markAdminNotificationsRead() {
  const auth = await requireAdmin();
  if (!auth.ok) return { success: false as const };
  const db = await createClient();
  const { error } = await db.from("notifications").update({ read: true }).eq("student_id", auth.userId).eq("audience", "admin").eq("read", false);
  revalidatePath("/admin/notifications");
  return { success: !error };
}

export async function sendNotification(formData: FormData) {
  const auth = await requireAdmin();
  if (!auth.ok) return { success: false as const, error: auth.error };
  const title = String(formData.get("title") || "").trim();
  const body = String(formData.get("body") || "").trim();
  const audience = String(formData.get("audience") || "students");
  if (!title || !body) return { success: false as const, error: "Title and body are required" };
  let db;
  try { db = createAdminClient(); } catch { db = await createClient(); }
  const recipientIds = new Set<string>();
  if (["students", "both", "all", "active", "inactive"].includes(audience)) {
    let query = db.from("profiles").select("id").eq("role", "student");
    if (audience === "active") query = query.eq("status", "active");
    if (audience === "inactive") query = query.eq("status", "inactive");
    const { data, error } = await query;
    if (error) return { success: false as const, error: error.message };
    for (const row of data || []) recipientIds.add(row.id);
  }
  if (["agents", "both"].includes(audience)) {
    const { data, error } = await db.from("referral_profiles").select("user_id").eq("account_type", "agent");
    if (error) return { success: false as const, error: error.message };
    for (const row of data || []) recipientIds.add(row.user_id);
  }
  if (!recipientIds.size) return { success: false as const, error: "No recipients found" };
  const rows = [...recipientIds].map((id) => ({ student_id: id, title, body, read: false, audience: "student", action_url: "/notifications" }));
  const { error } = await db.from("notifications").insert(rows);
  if (error) return { success: false as const, error: error.message };
  revalidatePath("/notifications"); revalidatePath("/agent/dashboard"); revalidatePath("/admin/notifications"); revalidatePath("/admin/announcements");
  return { success: true as const, count: rows.length };
}
