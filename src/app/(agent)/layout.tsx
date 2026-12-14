import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import AgentSidebar from "@/components/referral/AgentSidebar";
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
          <div className="min-w-0 flex-1">
            <p className="font-heading text-[18px] font-extrabold leading-tight text-emerald-900 sm:text-xl">Independent Agent Programme</p>
          </div>
          <Link href="/agent/notifications" aria-label={`Agent notifications${unreadCount ? `, ${unreadCount} unread` : ""}`} className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-emerald-900 hover:bg-emerald-50">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg>
            {unreadCount > 0 && <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-red-600" />}
          </Link>
          <Link href="/agent/account" aria-label="Agent profile" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-800 text-sm font-extrabold text-white ring-2 ring-emerald-100">{initials}</Link>
          <AgentSidebar mode="mobile" />
        </div>
      </header>
      <div className="mx-auto flex w-full max-w-7xl gap-5 px-3 py-4 sm:px-5">
        <AgentSidebar mode="desktop" />
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
