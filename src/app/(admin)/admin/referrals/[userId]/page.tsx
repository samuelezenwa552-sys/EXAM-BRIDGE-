import { getReferrerAdminDetail } from "@/lib/data/referral/admin";
import { formatNaira } from "@/lib/data/referral/money";
import PayoutPanel from "@/components/referral/PayoutPanel";
import AgentStatusButtons from "@/components/referral/AgentStatusButtons";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import CopyValue from "@/components/referral/CopyValue";

export const dynamic = "force-dynamic";

export default async function AdminAgentDetailPage({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  const { userId } = await params;
  const detail = await getReferrerAdminDetail(userId);
  const supabase = await createClient();
  const {
    data: bankRequests,
    error: bankRequestsError,
  } = await supabase
    .from("referral_bank_change_requests")
    .select("id,status,proposed_bank_name,proposed_account_number,proposed_account_name,created_at,review_note")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(10);

  if (!detail.profile) notFound();

  const profile = detail.profile;
  const person = profile.profiles as {
    full_name?: string;
    email?: string;
    phone?: string;
    created_at?: string;
    role?: string;
  } | null;
  const totalRegistered = detail.referrals.length;
  const totalSubscribed = detail.referrals.filter(
    (r) => r.status === "subscribed"
  ).length;
  const unpaidTotal = detail.unpaid.reduce(
    (sum, commission) => sum + Number(commission.amount_kobo || 0),
    0
  );
  const paidTotal = detail.commissions
    .filter((commission) => commission.status === "paid")
    .reduce((sum, commission) => sum + Number(commission.amount_kobo || 0), 0);

  return (
    <main className="mx-auto w-full max-w-5xl space-y-5 p-3 sm:p-4 md:p-7">
      <Link
        href="/admin/referrals?view=confirmed"
        className="inline-flex min-h-10 items-center text-sm font-semibold text-emerald-800"
      >
        ← Back to Referral Management
      </Link>

      {(detail.error || bankRequestsError) && (
        <div
          role="alert"
          className="break-words rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950"
        >
          Some agent details could not be loaded.
          <p className="mt-1">
            {[detail.error, bankRequestsError?.message]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
      )}

      <header className="rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-yellow-50 p-4 sm:p-5">
        <p className="text-xs font-bold uppercase tracking-wider text-emerald-800">
          Agent account
        </p>
        <h1 className="mt-1 break-words text-2xl font-extrabold text-emerald-950 sm:text-3xl">
          {person?.full_name || "Agent details"}
        </h1>
        <p className="mt-1 break-all text-sm text-slate-600">
          {person?.email || "Email unavailable"} · {person?.phone || "No phone number"}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${
              profile.status === "active"
                ? "bg-emerald-100 text-emerald-900"
                : "bg-amber-100 text-amber-900"
            }`}
          >
            {profile.status === "active"
              ? "Confirmed agent"
              : `Application ${profile.status}`}
          </span>
          {profile.status === "active" && (
            <span className="break-all rounded-full bg-white px-3 py-1 font-mono text-xs text-slate-700">
              {profile.referral_code}
            </span>
          )}
        </div>
        <div className="mt-4">
          <AgentStatusButtons userId={userId} />
        </div>
      </header>

      <section className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-4">
        {[
          { label: "Registered referrals", value: totalRegistered, tone: "border-sky-200 bg-sky-50 text-sky-950" },
          { label: "Subscribed students", value: totalSubscribed, tone: "border-emerald-200 bg-emerald-50 text-emerald-950" },
          { label: "Unpaid commission", value: formatNaira(unpaidTotal), tone: "border-amber-200 bg-amber-50 text-amber-950" },
          { label: "Paid commission", value: formatNaira(paidTotal), tone: "border-violet-200 bg-violet-50 text-violet-950" },
        ].map((item) => (
          <div key={item.label} className={`min-w-0 rounded-2xl border p-3 sm:p-4 ${item.tone}`}>
            <p className="text-xs leading-5">{item.label}</p>
            <p className="mt-1 break-words text-xl font-extrabold sm:text-2xl">
              {item.value}
            </p>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <h2 className="text-lg font-extrabold text-slate-900">
          Personal information
        </h2>
        <div className="mt-3 grid min-w-0 gap-3 text-sm sm:grid-cols-2">
          {[
            ["Full name", person?.full_name],
            ["Email", person?.email],
            ["Phone", person?.phone],
            ["Account role", person?.role],
            ["Agent ID", userId],
            [
              "Application date",
              profile.created_at
                ? new Date(profile.created_at).toLocaleDateString("en-NG")
                : "—",
            ],
          ].map(([label, value]) => (
            <div key={label} className="min-w-0 rounded-xl bg-slate-50 p-3">
              <span className="block text-xs text-slate-500">{label}</span>
              <b className="mt-1 block break-all">{value || "—"}</b>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-emerald-200 bg-white p-4">
        <h2 className="text-lg font-extrabold text-emerald-950">
          Verified payout account
        </h2>
        <p className="mb-3 text-sm text-slate-600">
          Only approved bank details should be used when processing agent payouts.
        </p>
        <div className="grid min-w-0 gap-3 sm:grid-cols-3">
          {[
            ["Bank", profile.bank_name],
            ["Account number", profile.account_number],
            ["Account name", profile.account_name],
          ].map(([label, value]) => (
            <div key={label} className="min-w-0 rounded-xl bg-emerald-50 p-3">
              <span className="block text-xs text-slate-500">{label}</span>
              <b className="mt-1 block break-all">{value || "Not verified"}</b>
              {value && <CopyValue value={String(value)} />}
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-sky-200 bg-white p-4">
        <h2 className="text-lg font-extrabold text-slate-900">
          Bank submission history
        </h2>
        {(bankRequests || []).length ? (
          <div className="mt-3 space-y-3">
            {(bankRequests || []).map((request) => (
              <article key={request.id} className="rounded-xl bg-slate-50 p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <b className="break-words">
                    {request.proposed_bank_name} · {request.proposed_account_number}
                  </b>
                  <span className="rounded-full bg-white px-2 py-1 text-xs capitalize">
                    {request.status}
                  </span>
                </div>
                <p className="mt-1 break-words">{request.proposed_account_name}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {new Date(request.created_at).toLocaleString("en-NG")}
                  {request.review_note ? ` · ${request.review_note}` : ""}
                </p>
              </article>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-sm text-slate-500">
            No bank submission history was found for this agent.
          </p>
        )}
      </section>

      <section className="rounded-2xl border border-emerald-200 bg-white p-4">
        <h2 className="mb-1 text-lg font-extrabold text-emerald-950">
          Agent commission payout
        </h2>
        <p className="mb-4 text-sm text-slate-600">
          Select eligible unpaid student commissions, process the transfer,
          upload its receipt and confirm payment.
        </p>
        <PayoutPanel
          userId={userId}
          unpaid={detail.unpaid.map((commission) => ({
            id: commission.id,
            amount_kobo: Number(commission.amount_kobo),
            referred_user_id: commission.referred_user_id,
            created_at: commission.created_at,
            referred_student_name:
              commission.referred_student?.full_name || "Referred student",
            referred_student_email: commission.referred_student?.email || "",
          }))}
        />
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="border-b p-4">
          <h2 className="text-lg font-extrabold">
            Referred students & commission status
          </h2>
          <p className="mt-1 text-xs text-slate-500 md:hidden">
            Swipe horizontally to see every column, or review the student cards below.
          </p>
        </div>

        <div className="space-y-3 p-3 md:hidden">
          {detail.referrals.map((referral) => {
            const commission = detail.commissions.find(
              (item) => item.referred_user_id === referral.referred_user_id
            );
            return (
              <article key={referral.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <b className="break-words">
                    {referral.referred_student?.full_name || "Student"}
                  </b>
                  <span className="rounded-full bg-white px-2 py-1 text-xs capitalize">
                    {referral.status}
                  </span>
                </div>
                <p className="mt-1 break-all text-xs text-slate-500">
                  {referral.referred_student?.email || "Email unavailable"}
                </p>
                <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <dt className="text-xs text-slate-500">Commission</dt>
                    <dd className="font-semibold">
                      {commission ? formatNaira(Number(commission.amount_kobo)) : "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Payment status</dt>
                    <dd className="font-semibold capitalize">
                      {commission?.status || "Not subscribed"}
                    </dd>
                  </div>
                </dl>
                <p className="mt-2 break-all font-mono text-[11px] text-slate-500">
                  Student ID: {referral.referred_user_id}
                </p>
              </article>
            );
          })}
          {detail.referrals.length === 0 && (
            <p className="p-4 text-center text-sm text-slate-500">
              No students have registered with this agent&apos;s code yet.
            </p>
          )}
        </div>

        <div className="hidden overflow-x-auto touch-pan-x md:block">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="p-3">Student</th>
                <th className="p-3">Student ID</th>
                <th className="p-3">Referral</th>
                <th className="p-3">Commission</th>
                <th className="p-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {detail.referrals.map((referral) => {
                const commission = detail.commissions.find(
                  (item) => item.referred_user_id === referral.referred_user_id
                );
                return (
                  <tr key={referral.id}>
                    <td className="p-3">
                      <b className="block">
                        {referral.referred_student?.full_name || "Student"}
                      </b>
                      <span className="block text-xs text-slate-500">
                        {referral.referred_student?.email || "Email unavailable"}
                      </span>
                    </td>
                    <td className="break-all p-3 font-mono text-xs">
                      {referral.referred_user_id}
                    </td>
                    <td className="p-3 capitalize">{referral.status}</td>
                    <td className="p-3">
                      {commission
                        ? formatNaira(Number(commission.amount_kobo))
                        : "—"}
                    </td>
                    <td className="p-3 capitalize">
                      {commission?.status || "Not subscribed"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {detail.referrals.length === 0 && (
            <p className="p-5 text-sm text-slate-500">
              No students have registered with this agent&apos;s code yet.
            </p>
          )}
        </div>
      </section>
    </main>
  );
}
