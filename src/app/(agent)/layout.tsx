import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/actions/auth";
import Logo from "@/components/brand/Logo";
import AgentSidebar from "@/components/referral/AgentSidebar";

export const dynamic = "force-dynamic";

export default async function AgentLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role,full_name")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.role === "admin") redirect("/admin/dashboard");

  const { data: agent } = await supabase
    .from("referral_profiles")
    .select("status,account_type,first_name")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!agent || agent.account_type !== "agent") redirect("/dashboard");
  if (agent.status !== "active") redirect(agent.status === "pending" ? "/referrals" : "/dashboard");

  const first = agent.first_name || profile?.full_name?.split(" ")[0] || "Agent";
  const { count: unreadNotifications } = await supabase.from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("student_id", user.id).eq("audience", "agent").eq("read", false);

  return (
    <div className="min-h-screen bg-page">
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-border bg-surface px-3 py-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-3">
          <AgentSidebar mode="mobile" />
          <Link href="/agent/dashboard" className="flex min-w-0 items-center gap-2">
            <Logo size={36} />
            <span className="min-w-0">
              <b className="block text-primary">ExamBridge</b>
              <small className="block text-text-muted">Agent Portal</small>
            </span>
          </Link>
        </div>
        <div className="flex shrink-0 items-center gap-2 text-sm sm:gap-3">
          <Link href="/agent/notifications" aria-label={`Agent notifications${unreadNotifications ? `, ${unreadNotifications} unread` : ""}`} className="relative flex h-10 w-10 items-center justify-center rounded-xl text-text-secondary hover:bg-primary-light">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M18 8a6 6 0 00-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg>
            {!!unreadNotifications && <span className="absolute right-0 top-0 min-w-[16px] rounded-full bg-red-600 px-1 text-center text-[10px] font-bold leading-4 text-white">{unreadNotifications > 9 ? "9+" : unreadNotifications}</span>}
          </Link>
          <span className="hidden text-text-secondary lg:inline">Welcome, {first}</span>
          <span className={"rounded-full px-2.5 py-1 text-xs font-semibold sm:px-3 " + (agent.status === "active" ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800")}>
            {agent.status}
          </span>
          <form action={signOut}>
            <button className="text-sm font-medium text-primary">Logout</button>
          </form>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-7xl gap-5 p-3 pb-6 md:p-6">
        <AgentSidebar mode="desktop" />
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
