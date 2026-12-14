import { getMyReferralDashboard } from "@/lib/actions/referral/core";
import { redirect } from "next/navigation";
import { formatNaira } from "@/lib/data/referral/money";
import WithdrawalRequestButton from "@/components/referral/WithdrawalRequestButton";

export const dynamic = "force-dynamic";

export default async function Page() {
  const d = await getMyReferralDashboard();
  if ("error" in d) {
    if (d.error === "Not signed in") redirect("/login");
    return <p>{d.error}</p>;
  }

  const openRequest = d.withdrawals.find((w: { status: string }) =>
    ["requested", "approved"].includes(String(w.status))
  );
  const reservedKobo = d.stats.reservedKobo || 0;
  const availableKobo = d.stats.unpaidKobo || 0;
  const monthStart = new Date();
  monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
  const paidThisMonthKobo = d.commissions
    .filter((c: { status: string; paid_at?: string | null }) => c.status === "paid" && c.paid_at && new Date(c.paid_at) >= monthStart)
    .reduce((sum: number, c: { amount_kobo: number }) => sum + Number(c.amount_kobo || 0), 0);

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-border bg-surface p-5 space-y-3">
        <h1 className="text-2xl font-bold">Withdrawals</h1>
        <p className="text-sm text-text-secondary">Your commission balance and withdrawal requests.</p>
        <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="min-w-0 overflow-hidden rounded-xl bg-page p-3"><p className="text-xs text-text-muted">Available to request</p><p className="break-words text-xl font-bold">{formatNaira(availableKobo)}</p></div>
          <div className="min-w-0 overflow-hidden rounded-xl bg-page p-3"><p className="text-xs text-text-muted">Reserved · awaiting transfer</p><p className="break-words text-xl font-bold">{formatNaira(reservedKobo)}</p></div>
          <div className="min-w-0 overflow-hidden rounded-xl bg-page p-3"><p className="text-xs text-text-muted">Already paid · total</p><p className="break-words text-xl font-bold">{formatNaira(d.stats.paidKobo || 0)}</p></div>
          <div className="min-w-0 overflow-hidden rounded-xl bg-page p-3"><p className="text-xs text-text-muted">Paid this month</p><p className="break-words text-xl font-bold">{formatNaira(paidThisMonthKobo)}</p></div>
        </div>
        {d.profile.status === "active" ? (
          <div className="space-y-2">
            <WithdrawalRequestButton available={availableKobo} hasOpenRequest={Boolean(openRequest)} />
            {openRequest && <p className="text-sm text-amber-700">You already have a withdrawal request awaiting administrator processing. Status: <b className="capitalize">{String(openRequest.status)}</b>.</p>}
            {reservedKobo > 0 && <p className="text-sm text-text-secondary">Reserved commissions are already attached to a payout. They cannot be requested again. Check Payments &amp; Receipts after the administrator completes the transfer.</p>}
          </div>
        ) : <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Withdrawals are available after agent approval.</p>}
      </section>

      <section className="rounded-2xl border border-border bg-surface p-5">
        <h2 className="font-semibold">Withdrawal request history</h2>
        {!d.withdrawals.length ? <p className="py-6 text-sm text-text-muted">No withdrawal requests yet. When you have an available balance, use Request withdrawal above.</p> :
          <div className="mt-3 divide-y divide-border">{d.withdrawals.map((w: {id:string;created_at:string;status:string;amount_kobo:number;note?:string|null}) =>
            <div key={w.id} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
              <div><p className="font-medium capitalize">{String(w.status).replaceAll("_"," ")}</p><p className="text-xs text-text-muted">{new Date(w.created_at).toLocaleString("en-NG")}</p>{w.note&&<p className="text-xs text-text-secondary">{w.note}</p>}</div>
              <b>{formatNaira(w.amount_kobo)}</b>
            </div>
          )}</div>}
      </section>
      <p className="text-xs text-text-muted">Completed transfers and their receipts are available under Payments &amp; Receipts.</p>
    </div>
  );
}
