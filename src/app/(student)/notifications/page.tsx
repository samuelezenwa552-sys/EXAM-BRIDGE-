import StudentHeader from "@/components/student/StudentHeader";
import Card from "@/components/ui/Card";
import { getCurrentProfile } from "@/lib/data/student/profile";
import { listNotificationsForStudent } from "@/lib/data/student/notifications";
import NotificationRow from "@/components/student/NotificationRow";
import MarkNotificationsReadOnOpen from "@/components/shared/MarkNotificationsReadOnOpen";
import { getMyNotificationAudiences } from "@/lib/data/notification-audiences";

export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const profile = await getCurrentProfile();
  const [list, audiences] = profile ? await Promise.all([listNotificationsForStudent(profile.id), getMyNotificationAudiences()]) : [[], []];
  return <div><StudentHeader title="Notifications" userName={profile?.full_name || "Student"} />
    <div className="mx-auto max-w-3xl space-y-3 px-4 py-5 sm:px-6">
      <MarkNotificationsReadOnOpen audiences={audiences.filter((a) => a !== "admin")} />
      {list.length === 0 ? <Card className="py-10 text-center"><p className="text-sm text-text-muted">No notifications yet.</p></Card> : list.map((n: { id: string; title: string; body: string | null; read: boolean; created_at: string; audience?: "student" | "agent" }) => <NotificationRow key={n.id} notification={n} audience={n.audience === "agent" ? "agent" : "student"} />)}
    </div>
  </div>;
}
