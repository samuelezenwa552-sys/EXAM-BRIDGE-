import { getReferrerAdminDetail } from "@/lib/data/referral/admin";
import { formatNaira } from "@/lib/data/referral/money";
import PayoutPanel from "@/components/referral/PayoutPanel";
import AgentStatusButtons from "@/components/referral/AgentStatusButtons";
import BankChangeReview from "@/components/referral/BankChangeReview";
import Link from "next/link";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

function Info({ label, value }: { label: string; value: string }) {
  return <div className="grid grid-cols-1 sm:grid-cols-[160px_1fr] gap-1 border-b border-border/60 py-2 text-sm"><span className="text-text-muted">{label}</span><span className="font-medium break-words">{value || "—"}</span></div>;
}

export default async function AdminReferrerDetailPage({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  const detail = await getReferrerAdminDetail(userId);
  if (!detail.profile) notFound();
  const prof = detail.profile.profiles as { full_name?: string; email?: string; phone?: string; state_of_origin?: string; created_at?: string } | null;
  const p = detail.profile as Record<string, unknown>;
  return <div className="p-4 md:p-6 space-y-6 max-w-5xl">
    <Link href="/admin/referrals" className="text-sm text-primary">← Back to Referrer Management</Link>
    <div className="rounded-2xl border border-border bg-surface p-4 md:p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs uppercase tracking-wide text-text-muted">Agent profile</p><h1 className="font-heading text-2xl font-bold">{prof?.full_name || "Agent"}</h1><p className="text-sm text-text-secondary">{prof?.email || ""}</p></div><span className="rounded-full border border-border px-3 py-1 text-sm capitalize">{String(p.status) === "active" ? "Approved" : String(p.status)}</span></div>
      <AgentStatusButtons userId={userId} status={String(p.status)} />
      <div className="rounded-xl border border-border p-3"><h2 className="font-semibold mb-2">Personal and account information</h2>
        <Info label="Full name" value={prof?.full_name || ""}/><Info label="Email" value={prof?.email || ""}/><Info label="Phone" value={prof?.phone || ""}/><Info label="State of origin" value={prof?.state_of_origin || ""}/><Info label="Agent status" value={String(p.status) === "active" ? "Approved" : String(p.status)}/><Info label="Referral code" value={String(p.referral_code || "")}/><Info label="Referral link" value={`${process.env.NEXT_PUBLIC_SITE_URL || "https://exam-bridge-one.vercel.app"}/register?ref=${encodeURIComponent(String(p.referral_code || ""))}`}/><Info label="Bank" value={String(p.bank_name || "")}/><Info label="Account number" value={String(p.account_number || "")}/><Info label="Account name" value={String(p.account_name || "")}/><Info label="Applied on" value={prof?.created_at ? new Date(prof.created_at).toLocaleString("en-NG") : ""}/>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">{[{label:"Students registered",value:detail.stats.referred},{label:"Commission records",value:detail.stats.commissionCount},{label:"Commission earned",value:formatNaira(detail.stats.earnedKobo)},{label:"Total paid",value:formatNaira(detail.stats.paidKobo)}].map(x=><div key={x.label} className="rounded-xl bg-page p-3"><p className="text-xs text-text-muted">{x.label}</p><p className="font-bold text-lg">{x.value}</p></div>)}</div>
    </div>
    <section className="rounded-2xl border border-border bg-surface p-4 space-y-3"><h2 className="font-heading font-semibold">Students registered under this agent</h2><div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left text-text-muted"><th className="p-2">Student</th><th className="p-2">Email</th><th className="p-2">Joined</th><th className="p-2">Referral status</th></tr></thead><tbody>{detail.referrals.map((r: Record<string, unknown>)=>{const student=r.student as {full_name?:string;email?:string}|null;return <tr key={String(r.id)} className="border-t border-border"><td className="p-2">{student?.full_name || "—"}</td><td className="p-2">{student?.email || "—"}</td><td className="p-2">{String(r.created_at || "").slice(0,10)}</td><td className="p-2 capitalize">{String(r.status || "registered")}</td></tr>})}</tbody></table>{detail.referrals.length===0&&<p className="text-sm text-text-muted py-3">No students registered through this agent yet.</p>}</div></section>
    <PayoutPanel userId={userId} unpaid={detail.unpaid.map((c: Record<string, unknown>)=>({id:String(c.id),amount_kobo:Number(c.amount_kobo),referred_user_id:String(c.referred_user_id),created_at:String(c.created_at)}))}/>
    <section className="rounded-2xl border border-border bg-surface p-4"><h2 className="font-heading font-semibold mb-3">Commission history</h2><div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left text-text-muted"><th className="p-2">Date</th><th className="p-2">Student ID</th><th className="p-2">Amount</th><th className="p-2">Status</th></tr></thead><tbody>{detail.commissions.map((c: Record<string, unknown>)=><tr key={String(c.id)} className="border-t border-border"><td className="p-2">{String(c.created_at||"").slice(0,10)}</td><td className="p-2 font-mono text-xs">{String(c.referred_user_id||"").slice(0,8)}…</td><td className="p-2">{formatNaira(Number(c.amount_kobo))}</td><td className="p-2 capitalize">{String(c.status)}</td></tr>)}</tbody></table>{detail.commissions.length===0&&<p className="text-sm text-text-muted py-3">No commissions recorded.</p>}</div></section>
    <section className="rounded-2xl border border-border bg-surface p-4"><h2 className="font-heading font-semibold mb-3">Bank-change / initial bank requests</h2>{detail.bankRequests.map((r: Record<string, unknown>)=><div key={String(r.id)} className="border-t border-border py-3 text-sm"><p className="font-semibold capitalize">{String(r.status)}</p><p>{String(r.proposed_bank_name || p.bank_name || "—")} · {String(r.proposed_account_name || p.account_name || "—")} · {String(r.proposed_account_number || p.account_number || "—")}</p><p className="text-xs text-text-muted">{String(r.created_at||"").slice(0,19).replace("T"," ")}</p><BankChangeReview requestId={String(r.id)} status={String(r.status)} /></div>)}{detail.bankRequests.length===0&&<p className="text-sm text-text-muted">No bank-change requests.</p>}</section>
    <section className="rounded-2xl border border-border bg-surface p-4"><h2 className="font-heading font-semibold mb-3">Payout history</h2>{detail.payouts.map((r: Record<string, unknown>)=><div key={String(r.id)} className="flex flex-wrap justify-between gap-2 border-t border-border py-3 text-sm"><span>{String(r.reference||"Payout")} · <span className="capitalize">{String(r.status)}</span></span><span>{formatNaira(Number(r.amount_kobo))}</span></div>)}{detail.payouts.length===0&&<p className="text-sm text-text-muted">No payouts recorded.</p>}</section>
  </div>;
}
