import Link from "next/link";
import {
  listReferralProfiles,
  referralAdminStats,
} from "@/lib/data/referral/admin";
import AgentStatusButtons from "@/components/referral/AgentStatusButtons";

export const dynamic = "force-dynamic";

export default async function AdminReferralsPage({
  searchParams,
}: { searchParams: Promise<{ status?: string }> }) {
  const params = await searchParams;
  const activeStatus = params.status || "";
  const [stats, profiles] = await Promise.all([
    referralAdminStats(),
    listReferralProfiles({ accountType: "agent", status: activeStatus || undefined }),
  ]);

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-text-primary">
            Referrer Management
          </h1>
          <p className="text-sm text-text-secondary">
            Review agent applications, manage agent accounts and pay eligible first-subscription commissions
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-sm">
          <Link
            href="/admin/referrals/payouts"
            className="rounded-lg border border-border px-3 py-2 bg-surface"
          >
            Payout history
          </Link>
          <Link
            href="/admin/referrals/settings"
            className="rounded-lg border border-border px-3 py-2 bg-surface"
          >
            Settings
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: "All agents", value: stats.agentProfiles, status: "" },
          { label: "Pending applications", value: stats.pendingAgents, status: "pending" },
          { label: "Active agents", value: stats.activeAgents, status: "active" },
          { label: "Suspended agents", value: stats.suspendedAgents, status: "suspended" },
        ].map((item) => (
          <Link key={item.label} href={item.status ? `/admin/referrals?status=${item.status}` : "/admin/referrals"}
            className={`rounded-xl border bg-surface p-3 hover:border-primary transition ${activeStatus === item.status ? "border-primary" : "border-border"}`}>
            <p className="text-[11px] text-text-muted uppercase">{item.label}</p>
            <p className="font-heading font-bold text-lg">{item.value}</p>
          </Link>
        ))}
      </div>

      <div className="flex flex-wrap gap-2 text-xs">
        {[ ["", "All"], ["pending", "Pending"], ["active", "Approved / Active"], ["rejected", "Rejected"], ["suspended", "Suspended"] ].map(([value, label]) => (
          <Link key={value} href={value ? `/admin/referrals?status=${value}` : "/admin/referrals"}
            className={`rounded-full border px-3 py-2 ${activeStatus === value ? "border-primary bg-primary-light text-primary" : "border-border bg-surface"}`}>{label}</Link>
        ))}
      </div>
      <div className="rounded-2xl border border-border bg-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-page text-left text-text-muted">
              <tr>
                <th className="p-3">Name</th>
                <th className="p-3">State</th>
                <th className="p-3">Type</th>
                <th className="p-3">Status</th>
                <th className="p-3">Code</th>
                <th className="p-3"></th>
              </tr>
            </thead>
            <tbody>
              {profiles.map((p: Record<string, unknown>) => {
                const prof = p.profiles as
                  | { full_name?: string; email?: string }
                  | null;
                const applicantName = [p.first_name, p.middle_name, p.last_name].filter(Boolean).join(" ");
                return (
                  <tr key={String(p.user_id)} className="border-t border-border">
                    <td className="p-3">
                      <Link href={`/admin/referrals/${p.user_id}`} className="font-medium text-primary hover:underline">
                        {prof?.full_name || applicantName || "Open applicant"}
                      </Link>
                      <p className="text-xs text-text-muted">{prof?.email}</p>
                    </td>
                    <td className="p-3">{String(p.state || "—")}</td>
                    <td className="p-3 capitalize">{String(p.account_type)}</td>
                    <td className="p-3 capitalize">{String(p.status)}</td>
                    <td className="p-3 font-mono text-xs">
                      {String(p.referral_code)}
                    </td>
                    <td className="p-3 space-y-1">
                      <Link
                        href={`/admin/referrals/${p.user_id}`}
                        className="inline-flex min-h-9 items-center rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
                      >
                        View application
                      </Link>
                      {p.account_type === "agent" && (
                        <AgentStatusButtons userId={String(p.user_id)} />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {profiles.length === 0 && (
            <p className="p-6 text-sm text-text-muted">
              No agents found in this status. Pending applications and active agents appear here.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
