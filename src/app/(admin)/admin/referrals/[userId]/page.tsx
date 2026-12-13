import { getReferrerAdminDetail } from "@/lib/data/referral/admin";
import { formatNaira } from "@/lib/data/referral/money";
import PayoutPanel from "@/components/referral/PayoutPanel";
import BankChangeReviewButtons from "@/components/referral/BankChangeReviewButtons";
import AgentStatusButtons from "@/components/referral/AgentStatusButtons";
import { referralLink } from "@/lib/data/referral/codes";
import Link from "next/link";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function AdminReferrerDetailPage({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  const { userId } = await params;
  const detail = await getReferrerAdminDetail(userId);
  if (!detail.profile) notFound();
  const prof = detail.profile.profiles as
    | { full_name?: string; email?: string; phone?: string }
    | null;

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-3xl">
      <Link href="/admin/referrals" className="text-sm text-primary">
        ← Back
      </Link>
      <div>
        <h1 className="font-heading text-2xl font-bold">
          {prof?.full_name || [detail.profile.first_name, detail.profile.middle_name, detail.profile.last_name].filter(Boolean).join(" ") || "Agent applicant"}
        </h1>
        <p className="text-sm text-text-secondary">
          {prof?.email} · {prof?.phone || "no phone"}
        </p>
        <p className="text-xs text-text-muted mt-1 capitalize">
          {detail.profile.account_type} · {detail.profile.status} · {detail.profile.referral_code}
        </p>
        <p className="text-xs text-text-muted">Applicant: {[detail.profile.first_name, detail.profile.middle_name, detail.profile.last_name].filter(Boolean).join(" ") || prof?.full_name || "—"}</p>
        <p className="text-xs text-text-muted">State: {detail.profile.state || "—"} · Registered: {detail.profile.created_at ? new Date(detail.profile.created_at).toLocaleDateString("en-NG") : "—"}</p>
        <p className="text-xs text-text-muted">Application review: {detail.profile.status === "pending" ? "Awaiting your decision" : `Previously reviewed as ${detail.profile.status}`}</p>
        <p className="break-all text-xs text-primary">Referral link: {referralLink(String(detail.profile.referral_code))}</p>
        {detail.profile.account_type === "agent" ? <div className="mt-2"><AgentStatusButtons userId={userId} /></div> : null}
      </div>

      <div className="rounded-xl border border-border bg-surface p-4 text-sm space-y-1">
        <p>
          <span className="text-text-muted">Bank:</span>{" "}
          {detail.profile.bank_name || "—"}
        </p>
        <p>
          <span className="text-text-muted">Account:</span>{" "}
          {detail.profile.account_number || "—"}
        </p>
        <p>
          <span className="text-text-muted">Name:</span>{" "}
          {detail.profile.account_name || "—"}
        </p>
      </div>

      <section className="rounded-xl border border-border bg-surface p-4 space-y-3">
        <h2 className="font-heading font-semibold">Referred students</h2>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div><p className="text-text-muted text-xs">Registered through this agent</p><p className="text-xl font-bold">{detail.referrals.length}</p></div>
          <div><p className="text-text-muted text-xs">First confirmed subscription commission earned</p><p className="text-xl font-bold">{new Set(detail.commissions.map((c) => c.referred_user_id)).size}</p></div>
        </div>
        <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left text-text-muted"><th className="py-2">Student</th><th className="py-2">Joined</th><th className="py-2">Subscription</th><th className="py-2">Commission</th></tr></thead><tbody>
          {detail.referrals.map((r: Record<string, unknown>) => { const student = r.student as {full_name?: string; email?: string} | null; const commissions = detail.commissions.filter((c) => c.referred_user_id === r.referred_user_id); const latest = commissions[0]; return <tr key={String(r.id)} className="border-t border-border"><td className="py-2"><p className="font-medium">{student?.full_name || "Student"}</p><p className="text-xs text-text-muted">{student?.email || ""}</p></td><td className="py-2">{new Date(String(r.created_at)).toLocaleDateString()}</td><td className="py-2 capitalize">{latest ? "Confirmed" : String(r.status || "Registered")}</td><td className="py-2 capitalize">{latest?.status || "Not eligible yet"}</td></tr>; })}
          {detail.referrals.length === 0 && <tr><td colSpan={4} className="py-3 text-text-muted">No referred students yet.</td></tr>}
        </tbody></table></div>
      </section>

      <section className="rounded-xl border border-border bg-surface p-4 space-y-2">
        <h2 className="font-heading font-semibold">Bank-change / initial bank requests</h2>
        {detail.bankRequests.map((r: Record<string, unknown>) => <div key={String(r.id)} className="border-t border-border py-2 text-sm"><div className="flex flex-wrap justify-between gap-2"><b className="capitalize">{String(r.status)}</b><span className="text-xs text-text-muted">{new Date(String(r.created_at)).toLocaleString()}</span></div><p>{String(r.proposed_bank_name || "")} · {String(r.proposed_account_name || "")} · {String(r.proposed_account_number || "")}</p>{r.reason ? <p className="text-xs text-text-muted">{String(r.reason)}</p> : null}{r.status === "pending" ? <BankChangeReviewButtons requestId={String(r.id)} /> : null}</div>)}
        {detail.bankRequests.length === 0 && <p className="text-sm text-text-muted">No bank-detail requests submitted.</p>}
      </section>

      <PayoutPanel
        userId={userId}
        unpaid={detail.unpaid.map((c) => ({
          id: c.id,
          amount_kobo: Number(c.amount_kobo),
          referred_user_id: c.referred_user_id,
          student_label: (detail.referrals.find((r: Record<string, unknown>) => r.referred_user_id === c.referred_user_id)?.student as { full_name?: string; email?: string } | null)?.full_name || c.referred_user_id.slice(0, 8),
          created_at: c.created_at,
        }))}
      />

      <div className="rounded-xl border border-border bg-surface p-4">
        <h2 className="font-heading font-semibold mb-2">Payout history</h2>
        <div className="space-y-2 text-sm">{detail.payouts.map((p: Record<string, unknown>) => <div key={String(p.id)} className="flex flex-wrap justify-between gap-2 border-b border-border/50 pb-2"><span>{String(p.reference || p.id)} · <span className="capitalize">{String(p.status)}</span></span><span>{formatNaira(Number(p.amount_kobo))}</span></div>)}{detail.payouts.length === 0 && <p className="text-text-muted">No payouts recorded.</p>}</div>
      </div>

      <div className="rounded-xl border border-border bg-surface p-4">
        <h2 className="font-heading font-semibold mb-2">Commission history</h2>
        <ul className="space-y-2 text-sm">
          {detail.commissions.map((c) => (
            <li
              key={c.id}
              className="flex justify-between border-b border-border/50 pb-1"
            >
              <span className="capitalize">{c.status}</span>
              <span>{formatNaira(Number(c.amount_kobo))}</span>
            </li>
          ))}
          {detail.commissions.length === 0 && (
            <li className="text-text-muted">None</li>
          )}
        </ul>
      </div>
    </div>
  );
}
