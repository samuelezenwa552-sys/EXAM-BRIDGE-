"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/actions/admin/guard";

export async function getAdminUnreadNotificationCount() {
  const auth = await requireAdmin();
  if (!auth.ok) return 0;
  const db = await createClient();
  const { count, error } = await db.from("notifications").select("id", { count: "exact", head: true }).eq("student_id", auth.userId).eq("audience", "admin").eq("read", false);
  if (error) { console.error("Admin unread notification count failed:", error.message); return 0; }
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
  try { db = createAdminClient(); } catch { return { success: false as const, error: "Server admin database access is not configured." }; }

  const rows: Array<{ student_id: string; title: string; body: string; read: boolean; audience: "student" | "agent"; action_url: string }> = [];
  if (["students", "both", "all", "active", "inactive"].includes(audience)) {
    let query = db.from("profiles").select("id").eq("role", "student");
    if (audience === "active") query = query.eq("status", "active");
    if (audience === "inactive") query = query.eq("status", "inactive");
    const { data, error } = await query;
    if (error) return { success: false as const, error: error.message };
    for (const row of data || []) rows.push({ student_id: row.id, title, body, read: false, audience: "student", action_url: "/notifications" });
  }
  if (["agents", "both"].includes(audience)) {
    const { data, error } = await db.from("referral_profiles").select("user_id").eq("account_type", "agent").eq("status", "active");
    if (error) return { success: false as const, error: error.message };
    for (const row of data || []) rows.push({ student_id: row.user_id, title, body, read: false, audience: "agent", action_url: "/agent/notifications" });
  }
  const unique = new Map(rows.map((row) => [`${row.student_id}:${row.audience}`, row]));
  const insertRows = [...unique.values()];
  if (!insertRows.length) return { success: false as const, error: "No recipients found" };
  const { error } = await db.from("notifications").insert(insertRows);
  if (error) return { success: false as const, error: error.message };
  revalidatePath("/notifications"); revalidatePath("/agent/notifications"); revalidatePath("/agent/dashboard"); revalidatePath("/admin/notifications");
  return { success: true as const, count: new Set(insertRows.map((row) => row.student_id)).size };
}


export async function markAdminNotificationRead(notificationId: string) {
  const auth = await requireAdmin();
  if (!auth.ok) return { success: false as const };
  const db = await createClient();
  const { error } = await db.from("notifications").update({ read: true })
    .eq("id", notificationId)
    .eq("student_id", auth.userId)
    .eq("audience", "admin");
  if (error) console.error("Admin notification read update failed:", error.message);
  revalidatePath("/admin/notifications");
  return { success: !error };
}

export async function markAdminEventNotificationsRead(eventKey: string) {
  const auth = await requireAdmin();
  if (!auth.ok) return { success: false as const };
  const db = await createClient();
  const { error } = await db.from("notifications").update({ read: true })
    .eq("student_id", auth.userId).eq("audience", "admin").eq("event_key", eventKey).eq("read", false);
  revalidatePath("/admin/notifications");
  return { success: !error };
}


/** Delete one notification belonging to the authenticated admin. */
export async function deleteAdminNotification(notificationId: string) {
  const auth = await requireAdmin();
  if (!auth.ok) return { success: false as const, error: auth.error };
  const db = await createClient();
  const { error } = await db.from("notifications").delete()
    .eq("id", notificationId).eq("student_id", auth.userId).eq("audience", "admin");
  if (error) return { success: false as const, error: error.message };
  revalidatePath("/admin/notifications");
  return { success: true as const };
}

/** Delete selected or all notifications from this admin's own inbox only. */
export async function deleteAdminNotifications(notificationIds?: string[]) {
  const auth = await requireAdmin();
  if (!auth.ok) return { success: false as const, error: auth.error };
  const db = await createClient();
  let query = db.from("notifications").delete()
    .eq("student_id", auth.userId).eq("audience", "admin");
  if (Array.isArray(notificationIds)) {
    const ids = [...new Set(notificationIds.filter((id) => typeof id === "string" && id.length > 0))];
    if (!ids.length) return { success: false as const, error: "Select at least one notification." };
    query = query.in("id", ids);
  }
  const { error } = await query;
  if (error) return { success: false as const, error: error.message };
  revalidatePath("/admin/notifications");
  return { success: true as const };
}
