import Link from "next/link";
import {
  listReferralProfiles,
  referralAdminStats,
} from "@/lib/data/referral/admin";
import { formatNaira } from "@/lib/data/referral/money";
import { setAgentStatus } from "@/lib/actions/referral/admin";
import AgentStatusButtons from "@/components/referral/AgentStatusButtons";

export const dynamic = "force-dynamic";

export default async function AdminReferralsPage() {
  const [stats, profiles] = await Promise.all([
    referralAdminStats(),
    listReferralProfiles(),
  ]);

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-text-primary">
            Referrals
          </h1>
          <p className="text-sm text-text-secondary">
            Manage student referrers, agents, commissions and payouts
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
          { label: "Profiles", value: stats.profiles },
          { label: "Pending agents", value: stats.pendingAgents },
          { label: "Unpaid", value: formatNaira(stats.unpaidKobo) },
          { label: "Paid out", value: formatNaira(stats.paidKobo) },
        ].map((s) => (
          <div
            key={s.label}
            className="rounded-xl border border-border bg-surface p-3"
          >
            <p className="text-[11px] text-text-muted uppercase">{s.label}</p>
            <p className="font-heading font-bold text-lg">{s.value}</p>
          </div>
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
                return (
                  <tr key={String(p.user_id)} className="border-t border-border">
                    <td className="p-3">
                      <p className="font-medium">
                        {prof?.full_name || "—"}
                      </p>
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
                        className="text-primary text-xs font-medium"
                      >
                        Open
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
              No referral profiles yet. They appear when students open Referrals
              or agents register.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
