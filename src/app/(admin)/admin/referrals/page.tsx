
import Link from "next/link";
import {
  listAgentProfiles,
  listPendingAgentBankRequests,
  referralAdminStats,
} from "@/lib/data/referral/admin";
import { formatNaira } from "@/lib/data/referral/money";
import AgentStatusButtons from "@/components/referral/AgentStatusButtons";
import BankChangeReview from "@/components/referral/BankChangeReview";

export const dynamic = "force-dynamic";

type View = "pending" | "confirmed" | "bank";

export default async function AdminReferralsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const params = await searchParams;

  const view: View =
    params.view === "confirmed" || params.view === "bank"
      ? params.view
      : "pending";

  const [stats, pendingResult, activeResult, bankResult] =
    await Promise.all([
      referralAdminStats(),
      listAgentProfiles("pending"),
      listAgentProfiles("active"),
      listPendingAgentBankRequests(),
    ]);

  const error = [
    stats.error,
    pendingResult.error,
    activeResult.error,
    bankResult.error,
  ]
    .filter(Boolean)
    .join(" · ");

  const pending = pendingResult.rows;
  const active = activeResult.rows;
  const bankRows = bankResult.rows;

  // Keep agent rows separate from bank-request rows.
  // Bank requests have applicant, while agent profiles have profiles.
  const selectedAgents =
    view === "pending" ? pending : active;

  const tabs = [
    {
      key: "pending",
      title: "Agents awaiting approval",
      count: pending.length,
      hint: "Review new agent applications",
      color: "from-amber-100 to-orange-50",
    },
    {
      key: "confirmed",
      title: "Confirmed agents",
      count: active.length,
      hint: "Approved agents, ranked by subscribed referrals",
      color: "from-emerald-100 to-teal-50",
    },
    {
      key: "bank",
      title: "Bank accounts awaiting approval",
      count: bankRows.length,
      hint: "Verify submitted payout account details",
      color: "from-sky-100 to-blue-50",
    },
  ] as const;

  return (
    <main className="mx-auto w-full max-w-6xl space-y-5 p-4 md:p-7">
      <header className="rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-100 via-lime-50 to-yellow-50 p-5 shadow-sm md:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="mb-2 inline-flex rounded-full bg-white/80 px-3 py-1 text-xs font-bold uppercase tracking-wider text-emerald-800">
              Partner programme · Admin workspace
            </p>

            <h1 className="text-3xl font-extrabold tracking-tight text-emerald-950 md:text-4xl">
              Referral Management
            </h1>

            <p className="mt-2 max-w-2xl text-base leading-7 text-emerald-900">
              Manage agent applications, confirm payout accounts and process
              agent commissions from one place.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href="/admin/referrals/payouts"
              className="rounded-xl border border-emerald-200 bg-white px-4 py-3 font-semibold text-emerald-900 shadow-sm"
            >
              Payout history
            </Link>

            <Link
              href="/admin/referrals/settings"
              className="rounded-xl border border-emerald-200 bg-white px-4 py-3 font-semibold text-emerald-900 shadow-sm"
            >
              Payout &amp; programme settings
            </Link>
          </div>
        </div>
      </header>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-900"
        >
          <b>Some referral records could not be loaded.</b>
          <p className="mt-1">{error}</p>
        </div>
      )}

      <section
        className="grid grid-cols-3 gap-2 md:gap-3"
        aria-label="Agent management sections"
      >
        {tabs.map((tab) => (
          <Link
            key={tab.key}
            href={`/admin/referrals?view=${tab.key}`}
            className={`rounded-2xl border bg-gradient-to-br p-3 shadow-sm transition hover:-translate-y-0.5 md:p-4 ${tab.color} ${
              view === tab.key
                ? "border-emerald-500 ring-2 ring-emerald-300"
                : "border-emerald-100"
            }`}
          >
            <p className="text-[11px] font-bold leading-tight text-slate-700 md:text-sm">
              {tab.title}
            </p>

            <p className="mt-1 text-2xl font-extrabold text-emerald-950 md:text-3xl">
              {tab.count}
            </p>

            <p className="mt-1 hidden text-xs text-slate-600 sm:block">
              {tab.hint}
            </p>
          </Link>
        ))}
      </section>

      <section className="grid grid-cols-2 gap-2 md:max-w-xl">
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
          <p className="text-xs font-semibold text-amber-900">
            Unpaid agent commissions
          </p>
          <p className="text-xl font-extrabold text-amber-950">
            {formatNaira(stats.unpaidKobo)}
          </p>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
          <p className="text-xs font-semibold text-emerald-900">
            Commissions paid
          </p>
          <p className="text-xl font-extrabold text-emerald-950">
            {formatNaira(stats.paidKobo)}
          </p>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-emerald-100 bg-white shadow-sm">
        <div className="border-b border-emerald-100 bg-gradient-to-r from-emerald-50 to-yellow-50 p-4 md:p-5">
          <h2 className="text-xl font-extrabold text-emerald-950">
            {tabs.find((tab) => tab.key === view)?.title}
          </h2>

          <p className="mt-1 text-sm text-slate-600">
            {view === "pending"
              ? "Only agent applications waiting for your decision appear here."
              : view === "confirmed"
                ? "Approved agents are ranked by their outstanding subscribed-student commissions. Registered and subscribed student counts are shown separately."
                : "Only submitted bank details waiting for your verification appear here."}
          </p>
        </div>

        {view === "bank" ? (
          <div className="divide-y divide-emerald-100">
            {bankRows.map((request) => (
              <article
                key={request.id}
                className="space-y-3 p-4 md:p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-slate-900">
                      {request.applicant?.full_name ||
                        "Agent name unavailable"}
                    </h3>

                    <p className="text-sm text-slate-600">
                      {request.applicant?.email || request.user_id}
                    </p>

                    <p className="text-xs text-slate-500">
                      Submitted{" "}
                      {new Date(request.created_at).toLocaleString("en-NG")}
                    </p>
                  </div>

                  <Link
                    href={`/admin/referrals/${request.user_id}`}
                    className="rounded-lg bg-emerald-700 px-3 py-2 text-sm font-semibold text-white"
                  >
                    View agent
                  </Link>
                </div>

                <div className="grid gap-2 rounded-xl bg-slate-50 p-3 text-sm sm:grid-cols-3">
                  <p>
                    <span className="block text-xs text-slate-500">
                      Bank
                    </span>
                    <b>{request.proposed_bank_name}</b>
                  </p>

                  <p>
                    <span className="block text-xs text-slate-500">
                      Account number
                    </span>
                    <b className="font-mono">
                      {request.proposed_account_number}
                    </b>
                  </p>

                  <p>
                    <span className="block text-xs text-slate-500">
                      Account name
                    </span>
                    <b>{request.proposed_account_name}</b>
                  </p>
                </div>

                <BankChangeReview
                  requestId={request.id}
                  status={request.status}
                />
              </article>
            ))}

            {bankRows.length === 0 && (
              <p className="p-6 text-center text-sm text-slate-500">
                No agent bank accounts are awaiting approval.
              </p>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="p-3">Agent</th>
                  <th className="p-3">Agent ID / Code</th>

                  {view === "confirmed" && (
                    <>
                      <th className="p-3">Registered</th>
                      <th className="p-3">Subscribed</th>
                      <th className="p-3">Awaiting payout</th>
                    </>
                  )}

                  <th className="p-3">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-emerald-100">
                {selectedAgents.map((agent) => (
                  <tr key={agent.user_id}>
                    <td className="p-3">
                      <b className="block text-slate-900">
                        {agent.profiles?.full_name || "Name unavailable"}
                      </b>

                      <span className="text-xs text-slate-500">
                        {agent.profiles?.email || "Email unavailable"}
                      </span>
                    </td>

                    <td className="p-3">
                      <span className="block font-mono text-xs">
                        {agent.user_id.slice(0, 8).toUpperCase()}
                      </span>

                      <span className="text-xs text-slate-500">
                        {view === "confirmed"
                          ? agent.referral_code
                          : "Application ID"}
                      </span>
                    </td>

                    {view === "confirmed" && (
                      <>
                        <td className="p-3 tabular-nums">
                          {agent.registered_count}
                        </td>

                        <td className="p-3">
                          <span className="inline-flex rounded-full bg-emerald-100 px-3 py-1 font-bold text-emerald-900">
                            {agent.subscribed_count}
                          </span>
                        </td>

                        <td className="p-3">
                          <span className="inline-flex rounded-full bg-amber-100 px-3 py-1 font-bold text-amber-950">
                            {agent.awaiting_payout_count}
                          </span>
                        </td>
                      </>
                    )}

                    <td className="p-3">
                      <div className="flex min-w-[145px] flex-col items-start gap-2">
                        <Link
                          href={`/admin/referrals/${agent.user_id}`}
                          className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white"
                        >
                          View
                        </Link>

                        {view === "pending" && (
                          <AgentStatusButtons userId={agent.user_id} />
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {selectedAgents.length === 0 && (
              <p className="p-6 text-center text-sm text-slate-500">
                {view === "pending"
                  ? "There are no agent applications awaiting approval."
                  : "No confirmed agents yet. Approved agents will appear here."}
              </p>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
