"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

type Audience = "student" | "agent" | "admin";

const paths: Record<Audience, string> = {
  student: "/notifications",
  agent: "/agent/notifications",
  admin: "/admin/notifications",
};

export async function markOwnNotificationRead(id: string, audience: Audience) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in to manage notifications." };
  const { data: current, error: lookupError } = await supabase.from("notifications")
    .select("id,title,body,created_at")
    .eq("id", id).eq("student_id", user.id).eq("audience", audience).maybeSingle();
  if (lookupError || !current) return { error: lookupError?.message || "Notification not found." };
  const { error } = await supabase.from("notifications").update({ read: true })
    .eq("student_id", user.id).eq("title", current.title).eq("body", current.body);
  if (error) return { error: error.message };
  revalidatePath(paths[audience]);
  return { success: true as const };
}

/** A recipient can delete only their own notification, and only after it is read. */
export async function deleteOwnReadNotification(id: string, audience: Audience) {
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
