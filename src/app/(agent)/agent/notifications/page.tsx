import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import NotificationRow from "@/components/student/NotificationRow";
import MarkNotificationsReadOnOpen from "@/components/shared/MarkNotificationsReadOnOpen";
import { getMyNotificationAudiences } from "@/lib/data/notification-audiences";

export const dynamic = "force-dynamic";

export default async function AgentNotificationsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const audiences = await getMyNotificationAudiences();
  if (!audiences.includes("agent")) redirect("/dashboard");
  const visibleAudiences = audiences.filter((a) => a === "student" || a === "agent");
  const { data: notifications } = await supabase.from("notifications").select("id,title,body,read,created_at,action_url,audience").eq("student_id", user.id).in("audience", visibleAudiences).order("created_at", { ascending: false }).limit(50);
  return <div className="mx-auto max-w-3xl space-y-4 p-4 sm:p-6">
    <MarkNotificationsReadOnOpen audiences={visibleAudiences} />
    <div><h1 className="font-heading text-2xl font-bold text-[#073b31]">Agent notifications</h1><p className="mt-1 text-sm text-text-secondary">Updates about your agent account and the referral programme.</p></div>
    {(notifications || []).length ? (notifications || []).map((notification: { id: string; title: string; body: string | null; read: boolean; created_at: string; action_url?: string | null; audience: "student" | "agent" }) => <NotificationRow key={notification.id} notification={notification} audience={notification.audience === "student" ? "student" : "agent"} />) : <div className="rounded-2xl border border-border bg-surface p-8 text-center text-sm text-text-muted">No notifications yet.</div>}
  </div>;
}
