import BackNavigation from "@/components/shared/BackNavigation";
import RealtimeRefresh from "@/components/shared/RealtimeRefresh";
import { StudentMenuProvider } from "@/components/student/StudentMenuContext";
import { getCurrentProfileBrief, getCurrentProfile, isSubscriptionActive } from "@/lib/data/profile";
import OfflineBanner from "@/components/student/OfflineBanner";
import { createClient } from "@/lib/supabase/server";
import { getMyNotificationAudiences } from "@/lib/data/notification-audiences";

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
  const { data: agentProfile } = await supabase
    .from("referral_profiles")
    .select("status, account_type")
    .eq("user_id", profile.id)
    .maybeSingle();
  const hasAgentAccess = agentProfile?.account_type === "agent" && ["active", "pending"].includes(String(agentProfile?.status));
  const notificationAudiences = (await getMyNotificationAudiences()).filter((a) => a === "student" || a === "agent");
  const { count: unreadCount } = notificationAudiences.length ? await supabase.from("notifications").select("id", { count: "exact", head: true }).eq("student_id", profile.id).in("audience", notificationAudiences).eq("read", false) : { count: 0 };

  return (
    <StudentMenuProvider
      userName={brief.fullName}
      avatarUrl={brief.avatarUrl}
      isSubscribed={subscribed}
      unreadCount={unreadCount || 0}
      hasAgentAccess={hasAgentAccess}
    >
      <OfflineBanner />
      <RealtimeRefresh />
      <BackNavigation />
      {children}
    </StudentMenuProvider>
  );
}