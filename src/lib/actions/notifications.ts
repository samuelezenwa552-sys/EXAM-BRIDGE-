"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getMyNotificationAudiences } from "@/lib/data/notification-audiences";

type Audience = "student" | "agent" | "admin";

const paths: Record<Audience, string> = {
  student: "/notifications",
  agent: "/agent/notifications",
  admin: "/admin/notifications",
};

export async function getMyUnreadNotificationCount(): Promise<number> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return 0;
    const audiences = await getMyNotificationAudiences();
    if (!audiences.length) return 0;
    const { count, error } = await supabase.from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("student_id", user.id).in("audience", audiences).eq("read", false);
    if (error) { console.error("Unread notification count failed:", error.message); return 0; }
    return count || 0;
  } catch (error) {
    console.error("Unread notification count failed:", error);
    return 0;
  }
}

export async function markOwnNotificationRead(id: string, audience: Audience) {
  const allowedAudiences = await getMyNotificationAudiences();
  if (!allowedAudiences.includes(audience)) return { error: "This notification is not available to your account." };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in to manage notifications." };
  const { error } = await supabase.from("notifications").update({ read: true })
    .eq("id", id).eq("student_id", user.id).eq("audience", audience);
  if (error) return { error: error.message };
  revalidatePath(paths[audience]);
  return { success: true as const };
}

/** A recipient can delete only their own notification, and only after it is read. */
export async function deleteOwnReadNotification(id: string, audience: Audience) {
  const allowedAudiences = await getMyNotificationAudiences();
  if (!allowedAudiences.includes(audience)) return { error: "This notification is not available to your account." };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in to manage notifications." };

  const { data: notification, error: lookupError } = await supabase
    .from("notifications")
    .select("id, read")
    .eq("id", id)
    .eq("student_id", user.id)
    .eq("audience", audience)
    .maybeSingle();

  if (lookupError) return { error: lookupError.message };
  if (!notification) return { error: "Notification not found in your inbox." };
  if (!notification.read) return { error: "Mark this notification as read before deleting it." };

  const { error } = await supabase
    .from("notifications")
    .delete()
    .eq("id", id)
    .eq("student_id", user.id)
    .eq("audience", audience)
    .eq("read", true);
  if (error) return { error: error.message };
  revalidatePath(paths[audience]);
  return { success: true as const };
}

export async function markMyNotificationsRead(audiences: Audience[]) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in to manage notifications." };
  const roleAudiences = await getMyNotificationAudiences();
  const allowed = audiences.filter((a) => roleAudiences.includes(a));
  if (!allowed.length) return { success: true as const };
  const { error } = await supabase.from("notifications").update({ read: true })
    .eq("student_id", user.id).in("audience", allowed).eq("read", false);
  if (error) return { error: error.message };
  for (const audience of allowed) revalidatePath(paths[audience]);
  return { success: true as const };
}
