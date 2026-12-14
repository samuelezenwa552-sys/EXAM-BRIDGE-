import { StudentMenuProvider } from "@/components/student/StudentMenuContext";
import { getCurrentProfileBrief, getCurrentProfile, isSubscriptionActive } from "@/lib/data/profile";
import OfflineBanner from "@/components/student/OfflineBanner";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await getCurrentProfile();
  // Guest pages (e.g. /subjects preview) — no app shell
  if (!profile) {
    return <><OfflineBanner />
            {children}</>;
  }

  const brief = await getCurrentProfileBrief();
  const subscribed = isSubscriptionActive(profile);
  const supabase = await createClient();
  const { count: unreadCount } = await supabase.from("notifications").select("id", { count: "exact", head: true }).eq("student_id", profile.id).eq("read", false);

  return (
    <StudentMenuProvider
      userName={brief.fullName}
      avatarUrl={brief.avatarUrl}
      isSubscribed={subscribed}
      unreadCount={unreadCount || 0}
    >
      <OfflineBanner />
      {children}
    </StudentMenuProvider>
  );
}