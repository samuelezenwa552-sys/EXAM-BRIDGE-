import { createClient } from "@/lib/supabase/server";

export type NotificationAudience = "student" | "agent" | "admin";

/** Resolve notification audiences from the account's actual capabilities.
 * Student/agent are independent: profiles.role identifies the primary portal,
 * while referral_profiles grants the additional agent capability.
 */
export async function getMyNotificationAudiences(): Promise<NotificationAudience[]> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const [{ data: profile }, { data: referral }] = await Promise.all([
    supabase.from("profiles").select("role").eq("id", user.id).maybeSingle(),
    supabase.from("referral_profiles").select("account_type, status").eq("user_id", user.id).maybeSingle(),
  ]);

  if (profile?.role === "admin") return ["admin"];
  const audiences: NotificationAudience[] = [];
  if (profile?.role === "student") audiences.push("student");
  if (profile?.role === "agent" || (referral?.account_type === "agent" && ["pending", "active", "rejected", "suspended"].includes(String(referral.status)))) audiences.push("agent");
  return audiences;
}
