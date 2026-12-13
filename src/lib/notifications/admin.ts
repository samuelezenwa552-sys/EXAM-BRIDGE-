import { createAdminClient } from "@/lib/supabase/admin";

type AdminAlert = {
  title: string;
  body: string;
  actionUrl: string;
  eventKey?: string;
};

/** Best-effort operational alert delivery. Business actions must not fail if an alert cannot be recorded. */
export async function notifyAdmins(alert: AdminAlert) {
  try {
    const admin = createAdminClient();
    const { data: admins, error: lookupError } = await admin
      .from("profiles")
      .select("id")
      .eq("role", "admin");
    if (lookupError || !admins?.length) return;

    const rows = admins.map((profile: { id: string }) => ({
      student_id: profile.id,
      title: alert.title,
      body: alert.body,
      read: false,
      audience: "admin",
      action_url: alert.actionUrl,
      event_key: alert.eventKey || null,
    }));
    await admin.from("notifications").insert(rows);
  } catch (error) {
    console.error("Admin notification delivery failed", error);
  }
}
