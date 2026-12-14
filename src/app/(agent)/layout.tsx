import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import Logo from "@/components/brand/Logo";
import AgentSidebar from "@/components/referral/AgentSidebar";

export default async function AgentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, full_name")
    .eq("id", user.id)
    .single();
  if (profile?.role === "admin") redirect("/admin/dashboard");

  const { data: refProf } = await supabase
    .from("referral_profiles")
    .select("status, account_type")
    .eq("user_id", user.id)
    .maybeSingle();

  const { count: unreadCount } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("student_id", user.id)
    .eq("read", false);

  const isAgentApp =
    refProf &&
    refProf.account_type === "agent" &&
    ["pending", "active", "rejected", "suspended"].includes(
      String(refProf.status)
    );
  if (!isAgentApp) redirect("/dashboard");

  return (
    <div className="min-h-screen bg-page">
      <header className="border-b border-border bg-surface px-4 py-3 flex items-center justify-between">
        <Link href="/agent/dashboard" className="flex items-center gap-2">
          <Logo size={36} />
          <div>
            <p className="font-heading font-bold text-primary text-sm">
              Exam Bridge
            </p>
            <p className="text-[10px] text-text-muted uppercase">
              Independent agent programme
            </p>
          </div>
        </Link>
        <div className="flex items-center gap-3 text-sm">
          <AgentSidebar mode="mobile" />
          <Link href="/agent/notifications" className="relative text-primary font-medium">
            Notifications
            {(unreadCount || 0) > 0 && <span className="ml-1 inline-flex h-2 w-2 rounded-full bg-red-600 align-middle" aria-label="Unread notifications" />}
          </Link>
          {profile?.role === "student" && <Link href="/dashboard" className="text-primary font-medium">Student home</Link>}
          <span className="text-text-secondary truncate max-w-[30%]">
            {profile?.full_name || "Agent"}
          </span>
        </div>
      </header>
      <div className="mx-auto flex w-full max-w-7xl gap-5 px-3 py-4 sm:px-5">
        <AgentSidebar mode="desktop" />
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
