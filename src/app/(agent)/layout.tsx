import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import Logo from "@/components/brand/Logo";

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
              Agent · student account
            </p>
          </div>
        </Link>
        <div className="flex items-center gap-3 text-sm">
          <Link href="/dashboard" className="text-primary font-medium">
            Student home
          </Link>
          <span className="text-text-secondary truncate max-w-[30%]">
            {profile?.full_name || "Agent"}
          </span>
        </div>
      </header>
      <main>{children}</main>
    </div>
  );
}
