import AdminHeader from "@/components/admin/AdminHeader";
import Card from "@/components/ui/Card";
import NotificationComposer from "@/components/admin/NotificationComposer";
import { adminListAnnouncements } from "@/lib/data/admin/reports";
export const dynamic = "force-dynamic";
export default async function AnnouncementsPage() {
  const list = await adminListAnnouncements(100);
  return <div><AdminHeader title="Announcements" subtitle="Broadcast to students and agents" /><div className="mx-auto max-w-2xl space-y-5 px-4 py-5 sm:px-6"><Card><NotificationComposer /></Card><section className="space-y-2"><h2 className="font-semibold">Recently sent</h2>{list.length === 0 ? <p className="py-6 text-center text-sm text-text-muted">No announcements sent yet.</p> : list.map((n: {id:string;title:string;body:string|null;audience:string;created_at:string}) => <Card key={n.id} padding="sm"><p className="text-sm font-semibold">{n.title}</p><p className="mt-1 text-xs text-text-secondary">{n.body}</p><p className="mt-2 text-[10px] text-text-muted">{n.audience === "both" ? "Students + Agents" : n.audience === "agent" ? "Agents" : "Students"} · {new Date(n.created_at).toLocaleString("en-NG")}</p></Card>)}</section></div></div>;
}
