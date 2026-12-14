import Link from "next/link";
import { listReferralProfiles, referralAdminStats } from "@/lib/data/referral/admin";

export const dynamic = "force-dynamic";

export default async function AdminReferralsPage() {
  const [stats, profiles] = await Promise.all([referralAdminStats(), listReferralProfiles({ accountType: "agent" })]);
  return <div className="p-4 md:p-6 space-y-5 max-w-6xl mx-auto">
    <div className="flex flex-wrap items-center justify-between gap-3"><div>
      <h1 className="font-heading text-3xl md:text-4xl font-extrabold tracking-tight text-primary-dark">Referral Management</h1>
      <p className="mt-1 max-w-2xl text-sm md:text-base leading-relaxed text-text-secondary">Review agent applications, explore agent profiles, and manage commission payments from one workspace.</p>
    </div><div className="flex flex-wrap gap-2 text-sm"><Link href="/admin/referrals/payouts" className="rounded-lg border border-border px-3 py-2 bg-surface">Payout history</Link><Link href="/admin/referrals/settings" className="rounded-lg border border-border px-3 py-2 bg-surface">Settings</Link></div></div>
    <div className="grid grid-cols-2 gap-3 max-w-xl">
      {[{label:"Pending applications",value:stats.pendingAgents},{label:"Approved agents",value:stats.activeAgents}].map(s=><div key={s.label} className="rounded-2xl border border-primary/15 bg-gradient-to-br from-[#E4F8EC] to-white p-4 shadow-sm"><p className="text-[11px] font-bold tracking-wide text-primary-dark uppercase">{s.label}</p><p className="font-heading font-bold text-2xl">{s.value}</p></div>)}
    </div>
    <div className="rounded-2xl border border-primary/15 bg-surface overflow-hidden shadow-sm"><div className="overflow-x-auto"><table className="w-full text-sm"><thead className="bg-page text-left text-text-muted"><tr><th className="p-3">Agent</th><th className="p-3">State</th><th className="p-3">Application</th><th className="p-3">Referral code</th><th className="p-3">Menu</th></tr></thead><tbody>
      {profiles.map((p: Record<string, unknown>)=>{const prof=p.profiles as {full_name?:string;email?:string;state_of_origin?:string}|null; const status=String(p.status);return <tr key={String(p.user_id)} className="border-t border-border"><td className="p-3"><p className="font-medium">{prof?.full_name || "—"}</p><p className="text-xs text-text-muted">{prof?.email || ""}</p></td><td className="p-3">{prof?.state_of_origin || "—"}</td><td className="p-3"><span className="capitalize">{status === "active" ? "Approved" : status}</span></td><td className="p-3 font-mono text-xs">{String(p.referral_code || "—")}</td><td className="p-3"><Link href={`/admin/referrals/${p.user_id}`} className="inline-flex rounded-lg border border-border px-3 py-2 font-medium text-primary">View agent</Link></td></tr>})}
    </tbody></table>{profiles.length===0&&<p className="p-6 text-sm text-text-muted">No agent applications found.</p>}</div></div>
  </div>;
}
