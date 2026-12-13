import Link from "next/link";
import AdminHeader from "@/components/admin/AdminHeader";
import Card from "@/components/ui/Card";
import { adminListNotifications, adminListAnnouncements } from "@/lib/data/admin/reports";
import NotificationComposer from "@/components/admin/NotificationComposer";
import AdminNotificationReadButton from "@/components/admin/AdminNotificationReadButton";

export const dynamic = "force-dynamic";

export default async function AdminNotificationsPage() {
  const [alerts, announcements] = await Promise.all([adminListNotifications(100), adminListAnnouncements(30)]);
  const groups = [
    { key: "payment", title: "Student payments", rows: alerts.filter((n: { event_key?: string | null }) => n.event_key?.startsWith("payment:")) },
    { key: "withdrawal", title: "Agent withdrawals", rows: alerts.filter((n: { event_key?: string | null }) => n.event_key?.startsWith("withdrawal:")) },
    { key: "application", title: "Agent applications", rows: alerts.filter((n: { event_key?: string | null }) => n.event_key?.startsWith("agent_application:")) },
    { key: "registration", title: "Student registrations", rows: alerts.filter((n: { event_key?: string | null }) => n.event_key?.startsWith("registration:")) },
  ];
  const groupedIds = new Set(groups.flatMap((g) => g.rows.map((n: { id: string }) => n.id)));
  const otherAlerts = alerts.filter((n: { id: string }) => !groupedIds.has(n.id));

  return <div>
    <AdminHeader title="Notification Centre" subtitle={`${alerts.filter((n: { read: boolean }) => !n.read).length} unread operational alerts`} />
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-5 sm:px-6">
      <Card><div className="mb-3"><h2 className="font-heading text-base font-semibold">Send an announcement</h2><p className="mt-1 text-xs text-text-muted">Choose students, agents, or both. Dual-role users receive it in each selected dashboard.</p></div><NotificationComposer /></Card>
      <section className="space-y-3">
        <div><h2 className="font-heading text-lg font-semibold">Admin activity inbox</h2><p className="text-xs text-text-muted">Operational alerts that need your attention. Select an alert to open its management page.</p></div>
        {alerts.length === 0 ? <Card className="py-8 text-center text-sm text-text-muted">No operational alerts yet.</Card> : <>
          {groups.map((group) => group.rows.length > 0 && <div key={group.key} className="space-y-2"><h3 className="text-sm font-semibold">{group.title} <span className="text-text-muted">({group.rows.length})</span></h3>{group.rows.map((n: {id:string;title:string;body:string|null;read:boolean;created_at:string;action_url:string|null}) => <AlertCard key={n.id} n={n} />)}</div>)}
          {otherAlerts.length > 0 && <div className="space-y-2"><h3 className="text-sm font-semibold">Other activity</h3>{otherAlerts.map((n: {id:string;title:string;body:string|null;read:boolean;created_at:string;action_url:string|null}) => <AlertCard key={n.id} n={n} />)}</div>}
        </>}
      </section>
      <section className="space-y-2"><h2 className="font-heading text-lg font-semibold">Recent announcements</h2>{announcements.length === 0 ? <p className="text-sm text-text-muted">No announcements sent yet.</p> : announcements.map((n: {id:string;title:string;body:string|null;audience:string;created_at:string}) => <Card key={n.id} padding="sm"><div className="flex items-start justify-between gap-3"><div><p className="text-sm font-semibold">{n.title}</p><p className="mt-1 text-xs text-text-secondary">{n.body}</p></div><span className="shrink-0 rounded-full bg-primary-light px-2 py-1 text-[10px] font-semibold text-primary">{n.audience === "both" ? "Students + Agents" : n.audience === "agent" ? "Agents" : "Students"}</span></div><p className="mt-2 text-[10px] text-text-muted">{new Date(n.created_at).toLocaleString("en-NG")}</p></Card>)}</section>
    </div>
  </div>;
}

function AlertCard({ n }: { n: {id:string;title:string;body:string|null;read:boolean;created_at:string;action_url:string|null} }) {
  return <Card padding="sm" className={n.read ? "opacity-75" : "border-primary/30 bg-primary-light/20"}><div className="flex items-start gap-3"><span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${n.read ? "bg-border" : "bg-primary"}`} /><div className="min-w-0 flex-1"><p className="text-sm font-semibold">{n.title}</p>{n.body && <p className="mt-1 text-xs text-text-secondary">{n.body}</p>}<p className="mt-2 text-[10px] text-text-muted">{new Date(n.created_at).toLocaleString("en-NG")}</p><div className="flex items-center gap-4">{n.action_url && <Link href={n.action_url} className="mt-2 text-xs font-semibold text-primary hover:underline">Open relevant page →</Link>}{!n.read && <AdminNotificationReadButton id={n.id} />}</div></div></div></Card>;
}
