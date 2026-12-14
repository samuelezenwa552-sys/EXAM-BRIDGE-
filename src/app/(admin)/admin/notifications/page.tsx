import AdminHeader from "@/components/admin/AdminHeader";
import Card from "@/components/ui/Card";
import { createClient } from "@/lib/supabase/server";
import MarkAdminNotificationsRead from "@/components/admin/MarkAdminNotificationsRead";
import AdminNotificationGroupLink from "@/components/admin/AdminNotificationGroupLink";
import NotificationRow from "@/components/student/NotificationRow";

export const dynamic = "force-dynamic";

type AdminInboxItem = { id: string; title: string; body: string | null; read: boolean; created_at: string; action_url: string | null; event_key: string | null };

export default async function AdminNotificationsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  let inbox: AdminInboxItem[] = [];
  let loadError = "";
  if (user) {
    const { data, error } = await supabase.from("notifications")
      .select("id,title,body,read,created_at,action_url,event_key")
      .eq("student_id", user.id).eq("audience", "admin")
      .order("created_at", { ascending: false }).limit(100);
    if (error) loadError = error.message;
    else inbox = (data || []) as AdminInboxItem[];
  }
  const groups = [
    { key: "student_registered", label: "New student registrations", href: "/admin/users" },
    { key: "subscription_payment_submitted", label: "Subscription payments awaiting approval", href: "/admin/payments" },
    { key: "agent_bank_account_submitted", label: "Agent bank accounts to verify", href: "/admin/referrals?view=bank" },
    { key: "agent_withdrawal_requested", label: "Agent withdrawal requests", href: "/admin/referrals/payouts" },
    { key: "agent_application_submitted", label: "New agent applications", href: "/admin/referrals?view=pending" },
  ];
  const counts = new Map<string, number>();
  for (const item of inbox) counts.set(item.event_key || "other", (counts.get(item.event_key || "other") || 0) + 1);
  return <div>
    <AdminHeader title="Notifications" subtitle="Requests and platform updates" />
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-5 sm:px-6">
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
        <p className="font-semibold text-emerald-950">Administrator inbox</p>
        <p className="text-sm text-emerald-800">Only operational notifications received from student and agent activity appear here.</p>
      </div>
      <MarkAdminNotificationsRead />
      {loadError && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">Notifications could not be loaded: {loadError}. Confirm that the ExamBridge notification SQL migration has been run in Supabase.</div>}
      <section className="space-y-3"><h2 className="font-heading text-lg font-bold">Notification categories</h2><div className="grid gap-2 sm:grid-cols-2">{groups.map((group) => <AdminNotificationGroupLink key={group.key} eventKey={group.key} label={group.label} href={group.href} count={counts.get(group.key) || 0} />)}</div></section>
      <section className="space-y-2"><h2 className="font-heading text-lg font-bold">Inbox</h2>{inbox.length === 0 ? <p className="py-6 text-center text-sm text-text-muted">No admin notifications yet.</p> : inbox.map((n) => <Card key={n.id} padding="sm"><p className="text-sm font-semibold">{n.title}</p><p className="mt-1 text-sm text-text-secondary">{n.body}</p><p className="mt-1 text-xs text-text-muted">{new Date(n.created_at).toLocaleString()}</p></Card>)}</section>
    </div>
  </div>;
}
