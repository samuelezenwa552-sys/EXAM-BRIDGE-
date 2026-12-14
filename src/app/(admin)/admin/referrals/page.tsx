
import Link from "next/link";
import {
  listReferralProfiles,
  listPendingAgentBankRequests,
  referralAdminStats,
} from "@/lib/data/referral/admin";
import { formatNaira } from "@/lib/data/referral/money";
import AgentStatusButtons from "@/components/referral/AgentStatusButtons";
import BankChangeReview from "@/components/referral/BankChangeReview";

export const dynamic = "force-dynamic";

export default async function AdminReferralsPage() {
  const [stats, profileResult, bankResult] = await Promise.all([
    referralAdminStats(),
    listReferralProfiles(),
    listPendingAgentBankRequests(),
  ]);

  const profiles = profileResult.profiles;
  const agents = profiles.filter(
    (profile) => profile.account_type === "agent"
  );

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-text-primary">
            Referral Management
          </h1>
          <p className="text-sm text-text-secondary">
            Review agent applications, verify bank accounts, manage referrals,
            commissions and payouts.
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

      {(stats.error || profileResult.error || bankResult.error) && (
        <div
          role="alert"
          className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-900 space-y-1"
        >
          <p className="font-bold">
            Referral management could not load all database records.
          </p>

          {stats.error && <p>Summary: {stats.error}</p>}
          {profileResult.error && (
            <p>Agent/referrer list: {profileResult.error}</p>
          )}
          {bankResult.error && (
            <p>Bank verification queue: {bankResult.error}</p>
          )}

          <p>
            These errors are shown instead of displaying a misleading zero
            count.
          </p>
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: "Profiles", value: stats.profiles },
          { label: "Pending agents", value: stats.pendingAgents },
          { label: "Unpaid", value: formatNaira(stats.unpaidKobo) },
          { label: "Paid out", value: formatNaira(stats.paidKobo) },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-border bg-surface p-3"
          >
            <p className="text-[11px] text-text-muted uppercase">
              {item.label}
            </p>
            <p className="font-heading font-bold text-lg">{item.value}</p>
          </div>
        ))}
      </div>

      <section className="rounded-2xl border border-border bg-surface overflow-hidden">
        <div className="p-4 border-b border-border">
          <h2 className="font-heading text-lg font-bold">
            Agent applications
          </h2>
          <p className="text-sm text-text-secondary">
            Open an application to review the agent&apos;s details, approve or
            reject it, and manage their commissions and payouts.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-page text-left text-text-muted">
              <tr>
                <th className="p-3">Applicant</th>
                <th className="p-3">Status</th>
                <th className="p-3">Email</th>
                <th className="p-3">Applied</th>
                <th className="p-3">Actions</th>
              </tr>
            </thead>

            <tbody>
              {agents.map((agent) => {
                const user = agent.profiles as {
                  full_name?: string;
                  email?: string;
                } | null;

                return (
                  <tr key={agent.id} className="border-t border-border">
                    <td className="p-3 font-medium">
                      {user?.full_name || "Name unavailable"}
                    </td>

                    <td className="p-3 capitalize">{agent.status}</td>

                    <td className="p-3 text-xs">
                      {user?.email || "—"}
                    </td>

                    <td className="p-3 text-xs">
                      {agent.created_at
                        ? new Date(agent.created_at).toLocaleDateString(
                            "en-NG"
                          )
                        : "—"}
                    </td>

                    <td className="p-3 min-w-[190px] space-y-2">
                      <Link
                        href={`/admin/referrals/${agent.user_id}`}
                        className="inline-flex rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-white"
                      >
                        View application
                      </Link>

                      <AgentStatusButtons userId={String(agent.user_id)} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {agents.length === 0 && !profileResult.error && (
            <p className="p-5 text-sm text-text-muted">
              No agent applications were found.
            </p>
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-surface overflow-hidden">
        <div className="p-4 border-b border-border">
          <h2 className="font-heading text-lg font-bold">
            Bank account verification
          </h2>
          <p className="text-sm text-text-secondary">
            Review bank details submitted by agents. Approved details become
            eligible for payouts.
          </p>
        </div>

        {bankResult.requests.length ? (
          <div className="divide-y divide-border">
            {bankResult.requests.map((request) => {
              const applicant = request.applicant as {
                full_name?: string;
                email?: string;
              } | null;

              return (
                <div key={request.id} className="p-4 space-y-2">
                  <div className="flex flex-wrap justify-between gap-2">
                    <div>
                      <p className="font-semibold">
                        {applicant?.full_name || "Agent"}
                        <span className="font-normal text-text-muted">
                          {" "}
                          · {applicant?.email || request.user_id}
                        </span>
                      </p>

                      <p className="text-xs text-text-muted">
                        Submitted{" "}
                        {new Date(request.created_at).toLocaleString("en-NG")}
                      </p>
                    </div>

                    <Link
                      href={`/admin/referrals/${request.user_id}`}
                      className="text-sm text-primary underline"
                    >
                      View agent account
                    </Link>
                  </div>

                  <div className="grid gap-1 text-sm sm:grid-cols-3">
                    <p>
                      <span className="text-text-muted">Bank:</span>{" "}
                      {request.proposed_bank_name}
                    </p>

                    <p>
                      <span className="text-text-muted">Account:</span>{" "}
                      {request.proposed_account_number}
                    </p>

                    <p>
                      <span className="text-text-muted">Account name:</span>{" "}
                      {request.proposed_account_name}
                    </p>
                  </div>

                  {request.reason && (
                    <p className="text-xs text-text-secondary">
                      Note: {request.reason}
                    </p>
                  )}

                  <BankChangeReview
                    requestId={request.id}
                    status={request.status}
                  />
                </div>
              );
            })}
          </div>
        ) : !bankResult.error ? (
          <p className="p-5 text-sm text-text-muted">
            No bank accounts are waiting for verification.
          </p>
        ) : null}
      </section>

      <section className="rounded-2xl border border-border bg-surface overflow-hidden">
        <div className="p-4 border-b border-border">
          <h2 className="font-heading text-lg font-bold">
            All referral profiles
          </h2>
          <p className="text-sm text-text-secondary">
            Student referrers and agents, including their current referral
            status.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-page text-left text-text-muted">
              <tr>
                <th className="p-3">Name</th>
                <th className="p-3">Type</th>
                <th className="p-3">Status</th>
                <th className="p-3">Code</th>
                <th className="p-3">Email</th>
                <th className="p-3">Account</th>
              </tr>
            </thead>

            <tbody>
              {profiles.map((profile) => {
                const user = profile.profiles as {
                  full_name?: string;
                  email?: string;
                } | null;

                return (
                  <tr key={profile.id} className="border-t border-border">
                    <td className="p-3 font-medium">
                      {user?.full_name || "—"}
                    </td>

                    <td className="p-3 capitalize">
                      {profile.account_type}
                    </td>

                    <td className="p-3 capitalize">{profile.status}</td>

                    <td className="p-3 font-mono text-xs">
                      {profile.status === "active"
                        ? profile.referral_code
                        : "Hidden until approval"}
                    </td>

                    <td className="p-3 text-xs">
                      {user?.email || "—"}
                    </td>

                    <td className="p-3">
                      <Link
                        href={`/admin/referrals/${profile.user_id}`}
                        className="inline-flex rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-white"
                      >
                        View &amp; manage
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {profiles.length === 0 && !profileResult.error && (
            <p className="p-5 text-sm text-text-muted">
              No referral profiles have been created yet.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
