import Link from "next/link";
import { listReferralProfiles, referralAdminStats } from "@/lib/data/referral/admin";

export const dynamic = "force-dynamic";

export default async function AdminReferralsPage() {
  const [stats, profiles] = await Promise.all([referralAdminStats(), listReferralProfiles({ accountType: "agent" })]);
  return (
    <div className="box-border w-full min-w-0 max-w-6xl mx-auto overflow-x-clip p-4 md:p-6 space-y-5">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="font-heading text-3xl md:text-4xl font-extrabold tracking-tight text-primary-dark">Referral Management</h1>
          <p className="mt-1 max-w-2xl text-sm md:text-base leading-relaxed text-text-secondary">Review agent applications, explore agent profiles, and manage commission payments from one workspace.</p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2 text-sm">
          <Link href="/admin/referrals/payouts" className="rounded-lg border border-border px-3 py-2 bg-surface">Payout history</Link>
          <Link href="/admin/referrals/settings" className="rounded-lg border border-border px-3 py-2 bg-surface">Settings</Link>
        </div>
      </div>

      <div className="grid w-full max-w-xl min-w-0 grid-cols-2 gap-3">
        {[{label:"Pending applications",value:stats.pendingAgents},{label:"Approved agents",value:stats.activeAgents}].map(s=><div key={s.label} className="min-w-0 rounded-2xl border border-primary/15 bg-gradient-to-br from-[#E4F8EC] to-white p-4 shadow-sm"><p className="text-[11px] font-bold tracking-wide text-primary-dark uppercase">{s.label}</p><p className="font-heading font-bold text-2xl">{s.value}</p></div>)}
      </div>

      <section className="box-border w-full min-w-0 max-w-full rounded-2xl border border-primary/15 bg-surface shadow-sm">
        <p className="px-4 pt-3 text-xs text-text-muted md:hidden">Swipe left or right inside the table to see all agent details.</p>
        <div
          className="block w-full min-w-0 max-w-full overflow-x-auto overscroll-x-contain"
          style={{ WebkitOverflowScrolling: "touch", touchAction: "pan-x" }}
          aria-label="Scrollable agent applications table"
          role="region"
          tabIndex={0}
        >
          <table className="w-[1080px] min-w-[1080px] table-fixed text-sm">
            <colgroup>
              <col style={{ width: "220px" }} />
              <col style={{ width: "260px" }} />
              <col style={{ width: "150px" }} />
              <col style={{ width: "170px" }} />
              <col style={{ width: "150px" }} />
              <col style={{ width: "130px" }} />
            </colgroup>
            <thead className="bg-page text-left text-text-muted">
              <tr>
                <th className="whitespace-nowrap p-3">Agent</th>
                <th className="whitespace-nowrap p-3">Email</th>
                <th className="whitespace-nowrap p-3">State</th>
                <th className="whitespace-nowrap p-3">Application status</th>
                <th className="whitespace-nowrap p-3">Referral code</th>
                <th className="whitespace-nowrap p-3">Action</th>
              </tr>
            </thead>
            <tbody>
              {profiles.map((p: Record<string, unknown>)=>{
                const prof=p.profiles as {full_name?:string;email?:string;state_of_origin?:string}|null;
                const status=String(p.status);
                return <tr key={String(p.user_id)} className="border-t border-border">
                  <td className="whitespace-nowrap p-3 font-medium">{prof?.full_name || "—"}</td>
                  <td className="whitespace-nowrap p-3">{prof?.email || "—"}</td>
                  <td className="whitespace-nowrap p-3">{prof?.state_of_origin || "—"}</td>
                  <td className="whitespace-nowrap p-3"><span className="inline-flex rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold capitalize text-amber-800">{status === "active" ? "Approved" : status}</span></td>
                  <td className="whitespace-nowrap p-3 font-mono text-xs">{String(p.referral_code || "—")}</td>
                  <td className="whitespace-nowrap p-3"><Link href={`/admin/referrals/${p.user_id}`} className="inline-flex rounded-lg border border-border px-3 py-2 font-medium text-primary">View agent</Link></td>
                </tr>;
              })}
            </tbody>
          </table>
          {profiles.length===0&&<p className="p-6 text-sm text-text-muted">No agent applications found.</p>}
        </div>
      </section>
    </div>
  );
}
