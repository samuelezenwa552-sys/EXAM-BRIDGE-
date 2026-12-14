import Link from "next/link";
import Image from "next/image";
import AdminHeader from "@/components/admin/AdminHeader";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  let pendingAgentApplications = 0;
  try {
    const supabase = await createClient();
    const { count } = await supabase.from("referral_profiles")
      .select("user_id", { count: "exact", head: true })
      .eq("account_type", "agent").eq("status", "pending");
    pendingAgentApplications = count || 0;
  } catch { /* dashboard remains available if the count cannot load */ }

  return <div>
    <AdminHeader title="Dashboard" subtitle="Admin workspace" showLogo />
    <div className="px-4 sm:px-6 py-5 max-w-5xl mx-auto space-y-5">
      <div className="relative w-full h-[200px] md:h-[280px] rounded-2xl overflow-hidden">
        <Image src="/images/dashboard-hero.png" alt="" fill className="object-cover" priority sizes="(max-width: 1024px) 100vw, 1200px" />
        <div className="absolute inset-0 bg-gradient-to-br from-primary-dark/95 via-primary/75 to-accent-dark/50" />
        <div className="absolute inset-0 p-5 sm:p-8 flex flex-col justify-end">
          <h1 className="font-heading text-xl sm:text-2xl md:text-3xl font-bold text-white">Welcome back, Admin</h1>
          <p className="text-sm text-white/85 mt-1">Here&apos;s what&apos;s happening today.</p>
        </div>
      </div>

      <Link href="/admin/referrals?status=pending" className="flex items-center justify-between gap-3 rounded-xl border border-primary/20 bg-gradient-to-r from-[#E2F8EA] to-[#F4FFF7] px-4 py-3 shadow-sm hover:border-primary/40 transition">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-primary-dark">Agent applications</p>
          <div className="flex items-baseline gap-2"><span className="font-heading text-2xl font-extrabold text-primary-dark">{pendingAgentApplications}</span><span className="text-xs text-text-secondary">pending review</span></div>
          <p className="text-xs text-text-secondary">Applications awaiting your decision</p>
        </div>
        <span className="shrink-0 rounded-lg bg-white/90 border border-primary/15 px-3 py-2 text-xs font-bold text-primary">Review agents →</span>
      </Link>

      <div className="grid grid-cols-2 gap-3">
        <Link href="/admin/payments" className="rounded-2xl border border-[#F0D875] bg-gradient-to-br from-[#FFF4C7] to-[#FFFCED] p-4 min-h-[128px] shadow-sm hover:-translate-y-0.5 transition">
          <div className="w-10 h-10 rounded-xl bg-white/80 text-[#9A7200] flex items-center justify-center text-xl mb-3">₦</div>
          <p className="font-heading text-base font-bold text-text-primary">Payments</p>
          <p className="text-xs text-text-secondary mt-0.5">Review and approve receipts</p>
        </Link>
        <Link href="/admin/subjects" className="rounded-2xl border border-[#9BDDB8] bg-gradient-to-br from-[#D5F7E4] to-[#F0FFF6] p-4 min-h-[128px] shadow-sm hover:-translate-y-0.5 transition">
          <div className="w-10 h-10 rounded-xl bg-white/80 text-[#087443] flex items-center justify-center text-xl mb-3">📚</div>
          <p className="font-heading text-base font-bold text-text-primary">Subjects</p>
          <p className="text-xs text-text-secondary mt-0.5">Manage learning content</p>
        </Link>
      </div>
    </div>
  </div>;
}
