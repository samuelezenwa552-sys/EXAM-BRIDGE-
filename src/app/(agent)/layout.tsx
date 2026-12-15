import BackNavigation from "@/components/shared/BackNavigation";
import RealtimeRefresh from "@/components/shared/RealtimeRefresh";
import { redirect } from "next/navigation";
import AgentProfileMenu from "@/components/referral/AgentProfileMenu";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import AgentSidebar from "@/components/referral/AgentSidebar";
import LiveNotificationBell from "@/components/shared/LiveNotificationBell";
import { getAgentUnreadNotificationCount } from "@/lib/actions/agent/notifications";

export const dynamic = "force-dynamic";

export default async function AgentLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: profile }, { data: refProf }, unreadCount] = await Promise.all([
    supabase.from("profiles").select("role, full_name").eq("id", user.id).maybeSingle(),
    supabase.from("referral_profiles").select("status, account_type").eq("user_id", user.id).maybeSingle(),
    getAgentUnreadNotificationCount(),
  ]);
  if (profile?.role === "admin") redirect("/admin/dashboard");
  const isAgentApp = refProf?.account_type === "agent" && ["pending", "active", "rejected", "suspended"].includes(String(refProf.status));
  if (!isAgentApp) redirect("/dashboard");

  const fullName = (profile?.full_name || user.email || "Agent").trim();
  const initials = fullName.split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map((part: string) => part[0]).join("").toUpperCase() || "AG";

  return (
    <div className="min-h-screen bg-page">
      <RealtimeRefresh />
      <BackNavigation />
      <header className="sticky top-0 z-[100] border-b border-emerald-100 bg-white/95 px-3 py-2.5 backdrop-blur sm:px-5">
        <div className="mx-auto flex max-w-7xl items-center gap-3">
          <div className="order-1 shrink-0"><AgentSidebar mode="mobile" /></div>
          <div className="order-2 min-w-0 flex-1">
            <p className="sr-only">Agent workspace</p>
          </div>
          <div className="order-3">
            <Link
              href="/agent/account#bank-details"
              className="mr-1 inline-flex min-h-10 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-bold text-emerald-900 transition hover:bg-emerald-100 sm:mr-2 sm:px-4 sm:text-sm"
            >
              Account Update
            </Link>
          </div>
          <div className="order-4"><LiveNotificationBell href="/agent/notifications" initialCount={unreadCount} label="Agent notifications" /></div>
          <div className="order-5"><AgentProfileMenu initials={initials} /></div>
        </div>
      </header>
      <div className="mx-auto flex w-full max-w-7xl gap-5 px-3 py-4 sm:px-5">
        <AgentSidebar mode="desktop" />
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
