import { redirect } from "next/navigation";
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
      <header className="sticky top-0 z-40 border-b border-emerald-100 bg-white/95 px-3 py-2.5 backdrop-blur sm:px-5">
        <div className="mx-auto flex max-w-7xl items-center gap-3">
          <div className="order-1 shrink-0"><AgentSidebar mode="mobile" /></div>
          <div className="order-2 min-w-0 flex-1">
            <p className="font-heading text-base font-extrabold leading-tight text-emerald-900 sm:text-lg">Independent Agent Programme</p>
          </div>
          <div className="order-3"><LiveNotificationBell href="/agent/notifications" initialCount={unreadCount} label="Agent notifications" /></div>
          <Link href="/agent/account" aria-label="Agent profile" className="order-4 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-800 text-sm font-extrabold text-white ring-2 ring-emerald-100">{initials}</Link>
        </div>
      </header>
      <div className="mx-auto flex w-full max-w-7xl gap-5 px-3 py-4 sm:px-5">
        <AgentSidebar mode="desktop" />
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
