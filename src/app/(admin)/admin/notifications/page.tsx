import AdminHeader from "@/components/admin/AdminHeader";
import Card from "@/components/ui/Card";
import { createClient } from "@/lib/supabase/server";
import NotificationComposer from "@/components/admin/NotificationComposer";
import MarkAdminNotificationsRead from "@/components/admin/MarkAdminNotificationsRead";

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
  for (const item of inbox) if (!item.read) counts.set(item.event_key || "other", (counts.get(item.event_key || "other") || 0) + 1);
  return <div>
    <AdminHeader title="Notifications" subtitle="Requests and platform updates" />
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-5 sm:px-6">
      <Card><NotificationComposer /></Card>
      <MarkAdminNotificationsRead />
      {loadError && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">Notifications could not be loaded: {loadError}. Confirm that the ExamBridge notification SQL migration has been run in Supabase.</div>}
      <section className="space-y-3"><h2 className="font-heading text-lg font-bold">Action groups</h2><div className="grid gap-2 sm:grid-cols-2">{groups.map((group) => <a key={group.key} href={group.href} className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 p-4"><span className="text-sm font-semibold text-emerald-950">{group.label}</span><span className="rounded-full bg-amber-300 px-3 py-1 text-xs font-black text-emerald-950">{counts.get(group.key) || 0}</span></a>)}</div></section>
      <section className="space-y-2"><h2 className="font-heading text-lg font-bold">Recent admin notifications</h2>{inbox.length === 0 ? <p className="py-6 text-center text-sm text-text-muted">No admin notifications yet.</p> : inbox.map((n) => <Card key={n.id} padding="sm"><p className="text-sm font-semibold">{n.title}</p><p className="mt-1 text-sm text-text-secondary">{n.body}</p><p className="mt-1 text-xs text-text-muted">{new Date(n.created_at).toLocaleString()}</p></Card>)}</section>
    </div>
  </div>;
}
