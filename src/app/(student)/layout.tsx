import { StudentMenuProvider } from "@/components/student/StudentMenuContext";
import { getCurrentProfileBrief, getCurrentProfile, isSubscriptionActive } from "@/lib/data/profile";
import OfflineBanner from "@/components/student/OfflineBanner";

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
  const { createClient } = await import("@/lib/supabase/server");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: agentMembership } = user ? await supabase.from("referral_profiles").select("status,account_type").eq("user_id", user.id).maybeSingle() : { data: null };
  const { count: unreadNotifications } = user ? await supabase.from("notifications").select("id", { count: "exact", head: true }).eq("student_id", user.id).eq("read", false).or("audience.eq.student,audience.is.null") : { count: 0 };
  const agentStatus = agentMembership?.account_type === "agent" ? agentMembership.status : null;

  return (
    <StudentMenuProvider
      userName={brief.fullName}
      avatarUrl={brief.avatarUrl}
      isSubscribed={subscribed}
      agentStatus={agentStatus}
      unreadNotifications={unreadNotifications || 0}
    >
      <OfflineBanner />
      {children}
    </StudentMenuProvider>
  );
}