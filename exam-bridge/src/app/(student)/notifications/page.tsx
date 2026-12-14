import StudentHeader from "@/components/student/StudentHeader";
import Card from "@/components/ui/Card";
import { getCurrentProfile } from "@/lib/data/student/profile";
import { listNotificationsForStudent } from "@/lib/data/student/notifications";
import NotificationRow from "@/components/student/NotificationRow";

export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const profile = await getCurrentProfile();
  const list = profile ? await listNotificationsForStudent(profile.id) : [];
  return <div><StudentHeader title="Notifications" userName={profile?.full_name || "Student"} />
    <div className="mx-auto max-w-3xl space-y-3 px-4 py-5 sm:px-6">
      {list.length === 0 ? <Card className="py-10 text-center"><p className="text-sm text-text-muted">No notifications yet.</p></Card> : list.map((n: { id: string; title: string; body: string | null; read: boolean; created_at: string }) => <NotificationRow key={n.id} notification={n} />)}
    </div>
  </div>;
}
