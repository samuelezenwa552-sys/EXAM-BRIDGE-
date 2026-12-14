import { listPayouts } from "@/lib/data/referral/admin";
import { formatNaira } from "@/lib/data/referral/money";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function AdminPayoutsPage() {
  const result = await listPayouts();
  const rows = result.rows;
  return (
    <div className="p-4 md:p-6 space-y-4">
      <Link href="/admin/referrals" className="text-sm text-primary">
        ← Referrals
      </Link>
      <h1 className="font-heading text-2xl font-bold">Payout history</h1>
      {result.error && <div role="alert" className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-900">Payout records could not be loaded: {result.error}</div>}
      <div className="rounded-2xl border border-border bg-surface overflow-hidden">
        <p className="border-b border-border bg-page px-3 py-2 text-xs text-text-muted md:hidden">Swipe the table horizontally to view all columns.</p>
        <div className="overflow-x-auto touch-pan-x">
        <table className="w-full min-w-[680px] text-sm">
          <thead className="bg-page text-left text-text-muted">
            <tr>
              <th className="p-3">Reference</th>
              <th className="p-3">Recipient</th>
              <th className="p-3">Amount</th>
              <th className="p-3">Status</th>
              <th className="p-3">Date</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r: Record<string, unknown>) => {
              const prof = r.profiles as { full_name?: string } | null;
              return (
                <tr key={String(r.id)} className="border-t border-border">
                  <td className="p-3 font-mono text-xs">{String(r.reference)}</td>
                  <td className="p-3">{prof?.full_name || "—"}</td>
                  <td className="p-3">{formatNaira(Number(r.amount_kobo))}</td>
                  <td className="p-3 capitalize">{String(r.status)}</td>
                  <td className="p-3 text-xs text-text-muted">
                    {String(r.completed_at || r.created_at || "").slice(0, 10)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {rows.length === 0 && (
          <p className="p-6 text-sm text-text-muted">No payouts yet.</p>
        )}
        </div>
      </div>
    </div>
  );
}
