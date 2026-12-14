import RefreshOnMount from "@/components/shared/RefreshOnMount";
import Link from "next/link";
import StudentHeader from "@/components/student/StudentHeader";
import Card from "@/components/ui/Card";
import NotificationControls from "@/components/shared/NotificationControls";
import { getCurrentProfile } from "@/lib/data/student/profile";
import { listNotificationsForStudent } from "@/lib/data/student/notifications";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const profile = await getCurrentProfile();
  if (profile) {
    const supabase = await createClient();
    await supabase.from("notifications").update({ read: true }).eq("student_id", profile.id).eq("read", false).or("audience.eq.student,audience.is.null");
  }
  const list = profile ? await listNotificationsForStudent(profile.id) : [];

  return (
    <div>
      <RefreshOnMount />
      <StudentHeader title="Notifications" userName={profile?.full_name || "Student"} />
      <div className="px-4 sm:px-6 py-5 max-w-3xl mx-auto space-y-3">
        {list.length === 0 ? (
          <Card className="text-center py-10"><p className="text-sm text-text-muted">No notifications yet.</p></Card>
        ) : list.map((n: { id: string; title: string; body: string | null; read: boolean; created_at: string; action_url?: string | null }) => (
          <Card key={n.id} className={n.read ? "opacity-80" : "border-primary/20 bg-primary-light/15"} padding="sm">
            {n.action_url ? <Link href={n.action_url} className="font-semibold text-sm text-primary hover:underline">{n.title} →</Link> : <p className="font-semibold text-sm">{n.title}</p>}
            {n.body && <p className="text-sm text-text-secondary mt-1">{n.body}</p>}
            <p className="text-[10px] text-text-muted mt-2">{new Date(n.created_at).toLocaleString("en-NG")}</p>
            <NotificationControls id={n.id} audience="student" initiallyRead={n.read} />
          </Card>
        ))}
      </div>
    </div>
  );
}
