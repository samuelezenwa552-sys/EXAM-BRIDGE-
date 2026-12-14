import { getReferrerAdminDetail } from "@/lib/data/referral/admin";
import { formatNaira } from "@/lib/data/referral/money";
import PayoutPanel from "@/components/referral/PayoutPanel";
import AgentStatusButtons from "@/components/referral/AgentStatusButtons";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import CopyValue from "@/components/referral/CopyValue";
import AdminAgentDetailTabs from "@/components/admin/AdminAgentDetailTabs";

export const dynamic = "force-dynamic";

export default async function AdminAgentDetailPage({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  const detail = await getReferrerAdminDetail(userId);
  const supabase = await createClient();
  const { data: bankRequests } = await supabase.from("referral_bank_change_requests").select("id,status,proposed_bank_name,proposed_account_number,proposed_account_name,created_at,review_note").eq("user_id", userId).order("created_at", { ascending: false }).limit(10);
  if (!detail.profile) notFound();
  const profile = detail.profile;
  const person = profile.profiles as { full_name?: string; email?: string; phone?: string; created_at?: string; role?: string } | null;
  const totalRegistered = detail.referrals.length;
  const totalSubscribed = detail.referrals.filter((r) => r.status === "subscribed").length;

  const personal = <section className="rounded-2xl border border-slate-200 bg-white p-4">
    <h2 className="text-lg font-extrabold text-slate-900">Personal information</h2>
    <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
      <p><span className="block text-xs text-slate-500">Full name</span><b>{person?.full_name || "—"}</b></p>
      <p><span className="block text-xs text-slate-500">Email</span><b>{person?.email || "—"}</b></p>
      <p><span className="block text-xs text-slate-500">Phone</span><b>{person?.phone || "—"}</b></p>
      <p><span className="block text-xs text-slate-500">Account role</span><b>{person?.role || "—"}</b></p>
      <p><span className="block text-xs text-slate-500">Agent ID</span><b className="break-all font-mono text-xs">{userId}</b></p>
      <p><span className="block text-xs text-slate-500">Application date</span><b>{profile.created_at ? new Date(profile.created_at).toLocaleDateString("en-NG") : "—"}</b></p>
    </div>
  </section>;

  const bank = <section className="rounded-2xl border border-emerald-200 bg-white p-4">
    <h2 className="text-lg font-extrabold text-emerald-950">Verified payout account</h2>
    <p className="mb-3 text-sm text-slate-600">Only approved bank details are used when processing agent payouts.</p>
    <div className="grid gap-3 sm:grid-cols-3">
      <div className="rounded-xl bg-emerald-50 p-3"><span className="block text-xs text-slate-500">Bank</span><b>{profile.bank_name || "Not verified"}</b>{profile.bank_name && <CopyValue value={profile.bank_name}/>}</div>
      <div className="rounded-xl bg-emerald-50 p-3"><span className="block text-xs text-slate-500">Account number</span><b className="font-mono">{profile.account_number || "Not verified"}</b>{profile.account_number && <CopyValue value={profile.account_number}/>}</div>
      <div className="rounded-xl bg-emerald-50 p-3"><span className="block text-xs text-slate-500">Account name</span><b>{profile.account_name || "Not verified"}</b>{profile.account_name && <CopyValue value={profile.account_name}/>}</div>
    </div>
  </section>;

  const history = <section className="rounded-2xl border border-sky-200 bg-white p-4">
    <h2 className="text-lg font-extrabold text-slate-900">Bank submission history</h2>
    {(bankRequests || []).length ? <div className="mt-3 space-y-3">{(bankRequests || []).map((r) => <div key={r.id} className="rounded-xl bg-slate-50 p-3 text-sm"><div className="flex flex-wrap justify-between gap-2"><b>{r.proposed_bank_name} · {r.proposed_account_number}</b><span className="rounded-full bg-white px-2 py-1 text-xs capitalize">{r.status}</span></div><p>{r.proposed_account_name}</p><p className="text-xs text-slate-500">{new Date(r.created_at).toLocaleString("en-NG")}{r.review_note ? ` · ${r.review_note}` : ""}</p></div>)}</div> : <p className="mt-3 text-sm text-slate-500">No bank change requests recorded.</p>}
  </section>;

  const payout = <section className="rounded-2xl border border-emerald-200 bg-white p-4">
    <h2 className="mb-1 text-lg font-extrabold text-emerald-950">Agent commission payout</h2>
    <p className="mb-4 text-sm text-slate-600">Select eligible unpaid student commissions, process the transfer, upload its receipt and confirm payment.</p>
    <PayoutPanel userId={userId} unpaid={detail.unpaid.map((c) => ({ id:c.id, amount_kobo:Number(c.amount_kobo), referred_user_id:c.referred_user_id, created_at:c.created_at, referred_student_name:c.referred_student?.full_name || "Referred student", referred_student_email:c.referred_student?.email || "", }))} pendingPayout={detail.payouts.find((p) => p.status === "awaiting_transfer") || null} reserved={detail.commissions.filter((c) => c.status === "reserved" && detail.payouts.some((p) => p.id === c.payout_id && p.status === "awaiting_transfer")).map((c) => ({ id:c.id, amount_kobo:Number(c.amount_kobo), referred_user_id:c.referred_user_id, created_at:c.created_at, referred_student_name:c.referred_student?.full_name || "Referred student", referred_student_email:c.referred_student?.email || "", }))}/>
  </section>;

  const referrals = <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
    <div className="border-b p-4"><h2 className="text-lg font-extrabold">Referred students & commission status</h2></div>
    <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="p-3">Student</th><th className="p-3">Student ID</th><th className="p-3">Referral</th><th className="p-3">Commission</th><th className="p-3">Status</th></tr></thead><tbody className="divide-y">{detail.referrals.map((r) => { const commission = detail.commissions.find((c) => c.referred_user_id === r.referred_user_id); return <tr key={r.id}><td className="p-3"><b>{r.referred_student?.full_name || "Student"}</b><span className="block text-xs text-slate-500">{r.referred_student?.email || "Email unavailable"}</span></td><td className="p-3 font-mono text-xs">{r.referred_user_id.slice(0,12)}</td><td className="p-3 capitalize">{r.status}</td><td className="p-3">{commission ? formatNaira(Number(commission.amount_kobo)) : "—"}</td><td className="p-3 capitalize">{commission?.status || "Not subscribed"}</td></tr>; })}</tbody></table>{detail.referrals.length === 0 && <p className="p-5 text-sm text-slate-500">No students have registered with this agent&apos;s code yet.</p>}</div>
  </section>;

  return <main className="mx-auto max-w-5xl space-y-5 p-4 md:p-7">
    <Link href="/admin/referrals?view=confirmed" className="text-sm font-semibold text-emerald-800">← Back to Referral Management</Link>
    <header className="rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-yellow-50 p-5">
      <p className="text-xs font-bold uppercase tracking-wider text-emerald-800">Agent account</p>
      <h1 className="mt-1 text-2xl font-extrabold text-emerald-950">{person?.full_name || "Agent details"}</h1>
      <p className="mt-1 text-sm text-slate-600">{person?.email || "Email unavailable"} · {person?.phone || "No phone number"}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2"><span className={`rounded-full px-3 py-1 text-xs font-bold ${profile.status === "active" ? "bg-emerald-100 text-emerald-900" : "bg-amber-100 text-amber-900"}`}>{profile.status === "active" ? "Confirmed agent" : `Application ${profile.status}`}</span>{profile.status === "active" && <span className="rounded-full bg-white px-3 py-1 font-mono text-xs text-slate-700">{profile.referral_code}</span>}</div>
      <div className="mt-4"><AgentStatusButtons userId={userId}/></div>
    </header>
    <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
      <div className="rounded-2xl border border-sky-200 bg-sky-50 p-4"><p className="text-xs text-sky-900">Registered referrals</p><p className="text-2xl font-extrabold text-sky-950">{totalRegistered}</p></div>
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4"><p className="text-xs text-emerald-900">Subscribed students</p><p className="text-2xl font-extrabold text-emerald-950">{totalSubscribed}</p></div>
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4"><p className="text-xs text-amber-900">Unpaid commission</p><p className="text-xl font-extrabold text-amber-950">{formatNaira(detail.unpaid.reduce((s,c)=>s+Number(c.amount_kobo),0))}</p></div>
      <div className="rounded-2xl border border-violet-200 bg-violet-50 p-4"><p className="text-xs text-violet-900">Paid commission</p><p className="text-xl font-extrabold text-violet-950">{formatNaira(detail.commissions.filter(c=>c.status === "paid").reduce((s,c)=>s+Number(c.amount_kobo),0))}</p></div>
    </section>
    <AdminAgentDetailTabs personal={personal} bank={bank} history={history} payout={payout} referrals={referrals} />
  </main>;
}
