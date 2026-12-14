import RefreshOnMount from "@/components/shared/RefreshOnMount";
import Link from "next/link";
import AdminHeader from "@/components/admin/AdminHeader";
import Card from "@/components/ui/Card";
import { adminListNotifications } from "@/lib/data/admin/reports";
import NotificationControls from "@/components/shared/NotificationControls";

export const dynamic = "force-dynamic";

export default async function AdminNotificationsPage() {
  const alerts = await adminListNotifications(100);
  const { createClient } = await import("@/lib/supabase/server");
  const supabase = await createClient();
  const unreadIds = alerts.filter((n: { id: string; read: boolean }) => !n.read).map((n: { id: string }) => n.id);
  if (unreadIds.length) await supabase.from("notifications").update({ read: true }).in("id", unreadIds);
  const groups = [
    { key: "payment", title: "Student payments", rows: alerts.filter((n: { event_key?: string | null }) => n.event_key?.startsWith("payment:")) },
    { key: "withdrawal", title: "Agent withdrawals", rows: alerts.filter((n: { event_key?: string | null }) => n.event_key?.startsWith("withdrawal:")) },
    { key: "application", title: "Agent applications", rows: alerts.filter((n: { event_key?: string | null }) => n.event_key?.startsWith("agent_application:")) },
    { key: "registration", title: "Student registrations", rows: alerts.filter((n: { event_key?: string | null }) => n.event_key?.startsWith("registration:")) },
  ];
  const groupedIds = new Set(groups.flatMap((g) => g.rows.map((n: { id: string }) => n.id)));
  const otherAlerts = alerts.filter((n: { id: string }) => !groupedIds.has(n.id));

  return <div><RefreshOnMount />
    <AdminHeader title="Notification Centre" subtitle={`${alerts.filter((n: { read: boolean }) => !n.read).length} unread notifications`} />
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-5 sm:px-6">
      <section className="space-y-3">
        <div><h2 className="font-heading text-lg font-semibold">Your inbox</h2><p className="text-xs text-text-muted">Operational alerts sent to your admin account.</p></div>
        {alerts.length === 0 ? <Card className="py-8 text-center text-sm text-text-muted">Your inbox is clear. No notifications yet.</Card> : <>
          {groups.map((group) => group.rows.length > 0 && <div key={group.key} className="space-y-2"><h3 className="text-sm font-semibold">{group.title} <span className="text-text-muted">({group.rows.length})</span></h3>{group.rows.map((n: {id:string;title:string;body:string|null;read:boolean;created_at:string;action_url:string|null}) => <AlertCard key={n.id} n={n} />)}</div>)}
          {otherAlerts.length > 0 && <div className="space-y-2"><h3 className="text-sm font-semibold">Other notifications</h3>{otherAlerts.map((n: {id:string;title:string;body:string|null;read:boolean;created_at:string;action_url:string|null}) => <AlertCard key={n.id} n={n} />)}</div>}
        </>}
      </section>
    </div>
  </div>;
}

function AlertCard({ n }: { n: {id:string;title:string;body:string|null;read:boolean;created_at:string;action_url:string|null} }) {
  return <Card padding="sm" className={n.read ? "opacity-80" : "border-primary/30 bg-primary-light/15"}>
    <div className="flex items-start gap-3"><span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${n.read ? "bg-border" : "bg-red-500"}`} />
      <div className="min-w-0 flex-1"><p className="text-sm font-semibold">{n.title}</p>{n.body && <p className="mt-1 text-sm text-text-secondary">{n.body}</p>}
        <p className="mt-2 text-[10px] text-text-muted">{new Date(n.created_at).toLocaleString("en-NG")}</p>
        {n.action_url && <Link href={n.action_url} className="mt-2 inline-block text-xs font-semibold text-primary hover:underline">Open relevant page →</Link>}
        <NotificationControls id={n.id} audience="admin" initiallyRead={n.read} />
      </div>
    </div>
  </Card>;
}
