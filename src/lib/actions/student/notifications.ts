"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function markMyNotificationRead(id: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };
  const { error } = await supabase.from("notifications").update({ read: true }).eq("id", id).eq("student_id", user.id);
  if (error) return { error: error.message };
  revalidatePath("/notifications");
  revalidatePath("/agent/notifications");
  revalidatePath("/agent/dashboard");
  return { success: true as const };
}
