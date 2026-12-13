import { getMyReferralDashboard } from "@/lib/actions/referral/core";
import { redirect } from "next/navigation";
import { formatNaira } from "@/lib/data/referral/money";
import Link from "next/link";
import Image from "next/image";
export const dynamic="force-dynamic";
export default async function AgentDashboardPage(){
 const d=await getMyReferralDashboard(); if("error" in d){if(d.error==="Not signed in")redirect("/login");return <p className="rounded-xl bg-amber-50 p-4 text-amber-900">{d.error}</p>;}
 const name=d.profile.first_name||"Agent";
 const cards=[["Total students referred",d.stats.totalReferred],["Students with confirmed first subscription",d.stats.successful],["Students already paid",d.stats.paidStudents||0],["Students awaiting commission payment",d.stats.awaitingPaymentStudents||0],["Total commission earned",formatNaira(d.stats.earnedKobo)],["Unpaid commission",formatNaira(d.stats.unpaidKobo)],["Reserved for withdrawal",formatNaira(d.stats.reservedKobo||0)],["Total paid",formatNaira(d.stats.paidKobo)],["Pending withdrawals",d.withdrawals.filter((withdrawal: { status: string })=>["requested","approved"].includes(withdrawal.status)).length]];
 return <div className="space-y-5">
  <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-primary-dark via-primary to-accent-dark p-6 text-white md:p-8">
   <div className="relative z-10 max-w-2xl"><p className="text-sm text-white/80">EXAMBRIDGE AGENT PORTAL</p><h1 className="mt-2 text-3xl font-bold">Welcome, Agent {name}</h1><p className="mt-2 text-sm text-white/90">Grow your network, refer students to ExamBridge and monitor your referral earnings from one place.</p></div>
   <Image src="/images/dashboard-hero.png" alt="" width={640} height={400} priority className="pointer-events-none absolute right-0 top-0 h-full w-2/5 object-cover opacity-20"/>
  </section>
  {d.profile.status!=="active"&&<div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">{d.profile.status==="pending"?"Your agent application is awaiting administrator approval. Referral activity and withdrawals are locked until approval.":`Your agent account is ${d.profile.status}. Active referral privileges are unavailable.`} {d.profile.review_note||""}</div>}
  <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">{cards.map(([label,value])=><div key={String(label)} className="rounded-2xl border border-border bg-surface p-4"><p className="text-xs text-text-muted">{label}</p><p className="mt-2 text-xl font-bold text-text-primary">{value}</p></div>)}</div>
  <div className="grid gap-3 sm:grid-cols-2"><Link href="/agent/link" className="rounded-2xl border border-border bg-surface p-4 font-semibold text-primary">View and share referral link →</Link><Link href="/agent/withdrawals" className="rounded-2xl border border-border bg-surface p-4 font-semibold text-primary">Manage withdrawals →</Link></div>
  <section className="rounded-2xl border border-border bg-surface p-4 md:p-5">
   <div className="flex flex-wrap items-center justify-between gap-2">
    <div><h2 className="font-heading text-lg font-semibold">Students referred by you</h2><p className="text-xs text-text-muted">Every student registration attributed to your referral code or link.</p></div>
    <span className="rounded-full bg-primary-light px-3 py-1 text-xs font-semibold text-primary">{d.referrals.length} total</span>
   </div>
   {d.referrals.length === 0 ? <p className="py-8 text-center text-sm text-text-muted">No students have registered through your referral link or code yet.</p> : (
    <div className="mt-3 overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b border-border text-left text-xs text-text-muted"><th className="py-2 pr-3">Student</th><th className="py-2 pr-3">Registration date</th><th className="py-2 pr-3">Referral code</th><th className="py-2">Status</th></tr></thead><tbody>
     {d.referrals.map((referral) => { const student = Array.isArray(referral.student) ? referral.student[0] : referral.student; return <tr key={referral.id} className="border-b border-border/60"><td className="py-3 pr-3"><p className="font-medium">{student?.full_name || "Student account"}</p><p className="text-xs text-text-muted">{student?.email || ""}</p></td><td className="py-3 pr-3 whitespace-nowrap">{new Date(referral.created_at).toLocaleDateString("en-NG")}</td><td className="py-3 pr-3 font-mono text-xs">{referral.referral_code}</td><td className="py-3 capitalize">{referral.status === "subscribed" ? "Subscribed" : "Registered"}</td></tr>; })}
    </tbody></table></div>
   )}
  </section>
 </div>;
}
