import Link from "next/link";
import Image from "next/image";
import AdminHeader from "@/components/admin/AdminHeader";
import { adminGetDashboardStats } from "@/lib/data/admin/reports";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const stats = await adminGetDashboardStats();
  let latestSubject: { id: string; name: string } | null = null;
  try {
    const supabase = await createClient();
    const { data } = await supabase.from("subjects").select("id,name").order("created_at", { ascending: false }).limit(1).maybeSingle();
    latestSubject = data;
  } catch { /* dashboard remains available if the optional query fails */ }

  return (
    <div>
      <AdminHeader title="Dashboard" />
      <div className="mx-auto max-w-5xl space-y-5 px-4 py-5 sm:px-6">
        <div className="relative h-[200px] w-full overflow-hidden rounded-2xl md:h-[280px]">
          <Image src="/images/dashboard-hero.png" alt="" fill className="object-cover" priority sizes="(max-width: 1024px) 100vw, 1200px" />
          <div className="absolute inset-0 bg-gradient-to-br from-primary-dark/95 via-primary/75 to-accent-dark/50" />
          <div className="absolute inset-0 flex flex-col justify-end p-5 sm:p-8">
            <h1 className="font-heading text-xl font-bold text-white sm:text-2xl md:text-3xl">Welcome back, Admin</h1>
            <p className="mt-1 text-sm text-white/85">Here&apos;s what&apos;s happening today.</p>
          </div>
        </div>
        {latestSubject && (
          <section className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-amber-50 p-5 shadow-sm">
            <p className="text-xs text-text-muted">Continue managing</p>
            <h2 className="mt-1 font-heading text-lg font-bold text-text-primary">Latest subject: {latestSubject.name}</h2>
            <Link href={`/admin/subjects/${latestSubject.id}/topics`} className="mt-3 inline-flex rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white">Open subject</Link>
          </section>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Link href="/admin/users" className="min-h-[112px] rounded-2xl border border-emerald-200 bg-emerald-50 p-4 shadow-sm">
            <span className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-xl">👥</span>
            <p className="font-semibold text-text-primary">Students</p><p className="text-xs text-text-muted">{stats.students} accounts</p>
          </Link>
          <Link href="/admin/payments" className="min-h-[112px] rounded-2xl border border-amber-200 bg-amber-50 p-4 shadow-sm">
            <span className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-xl">₦</span>
            <p className="font-semibold text-text-primary">Payments</p><p className="text-xs text-text-muted">{stats.pendingPayments} awaiting approval</p>
          </Link>
        </div>
        <Link
          href="/admin/referrals"
          className="group flex w-full items-center gap-4 rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50 via-white to-amber-50 p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:p-5"
          aria-label="Open Referral Management"
        >
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-primary">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-6 w-6"
            >
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M20 8v6M23 11h-6" />
            </svg>
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-heading text-base font-bold text-text-primary sm:text-lg">
              Referral Management
            </span>
            <span className="mt-1 block text-xs text-text-muted sm:text-sm">
              Manage agents, referrals, commissions and payouts.
            </span>
          </span>
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-5 w-5 shrink-0 text-primary transition-transform group-hover:translate-x-1"
          >
            <path d="M5 12h14M12 5l7 7-7 7" />
          </svg>
        </Link>
      </div>
    </div>
  );
}
