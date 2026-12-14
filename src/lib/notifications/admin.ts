import { createAdminClient } from "@/lib/supabase/admin";

type AdminAlert = {
  title: string;
  body: string;
  actionUrl: string;
  eventKey?: string;
};

/** Best-effort operational alert delivery. Business actions must not fail if an alert cannot be recorded. */
export async function notifyAdmins(alert: AdminAlert): Promise<{ sent: boolean; error?: string }> {
  try {
    const admin = createAdminClient();
    const { data: admins, error: lookupError } = await admin
      .from("profiles")
      .select("id")
      .eq("role", "admin");
    if (lookupError) { console.error("Admin notification lookup failed", lookupError.message); return { sent: false, error: lookupError.message }; }
    if (!admins?.length) return { sent: false, error: "No admin accounts were found to receive this notification." };

    const rows = admins.map((profile: { id: string }) => ({
      student_id: profile.id,
      title: alert.title,
      body: alert.body,
      read: false,
      audience: "admin",
      action_url: alert.actionUrl,
      event_key: alert.eventKey || null,
    }));
    const { error: insertError } = await admin.from("notifications").insert(rows);
    if (insertError) { console.error("Admin notification insert failed", insertError.message); return { sent: false, error: insertError.message }; }
    return { sent: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown notification delivery error";
    console.error("Admin notification delivery failed", message);
    return { sent: false, error: message };
  }
}
