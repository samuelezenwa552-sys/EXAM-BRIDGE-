import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { formatNaira } from "@/lib/data/referral/money";

export const dynamic = "force-dynamic";

type PayoutItem = {
  commission?: { referred_user_id?: string } | null;
};

type PayoutRow = {
  id: string;
  reference: string | null;
  amount_kobo: number;
  status: string;
  receipt_path: string;
  paid_at: string | null;
  created_at: string;
  items?: PayoutItem[];
};

export default async function AgentReceiptsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data } = await supabase
    .from("referral_payouts")
    .select("id,reference,amount_kobo,status,receipt_path,paid_at,created_at,items:referral_payout_items(commission:referral_commissions(referred_user_id))")
    .eq("recipient_user_id", user.id)
    .not("receipt_path", "is", null)
    .order("created_at", { ascending: false });

  const rows = (data || []) as unknown as PayoutRow[];
  const studentIds = Array.from(new Set(
    rows.flatMap((row) => (row.items || [])
      .map((item) => item.commission?.referred_user_id)
      .filter((id): id is string => Boolean(id)))
  ));
  const { data: students } = studentIds.length
    ? await supabase.from("profiles").select("id,full_name").in("id", studentIds)
    : { data: [] };
  const names = new Map((students || []).map((student) => [student.id, student.full_name]));

  const receipts = await Promise.all(rows.map(async (row) => {
    const { data: signed } = await supabase.storage
      .from("referral-receipts")
      .createSignedUrl(row.receipt_path, 300);
    const included = (row.items || []).map((item) => {
      const studentId = item.commission?.referred_user_id;
      return studentId ? names.get(studentId) || "Referred student" : "Referred student";
    });
    return { ...row, url: signed?.signedUrl || null, included };
  }));

  return (
    <section className="rounded-2xl border border-border bg-surface p-5">
      <h1 className="text-2xl font-bold">Payment Receipts</h1>
      <p className="mt-1 text-sm text-text-secondary">Each receipt shows the students whose eligible commissions were included in that payout.</p>
      {!receipts.length ? (
        <p className="py-8 text-sm text-text-muted">No payment receipts have been uploaded for you yet.</p>
      ) : receipts.map((receipt) => (
        <div key={receipt.id} className="flex flex-wrap items-center justify-between gap-3 border-b py-3 text-sm">
          <div className="min-w-0">
            <b>{receipt.reference || "Payout"}</b>
            <p className="text-text-muted">{formatNaira(receipt.amount_kobo)} · {receipt.paid_at ? new Date(receipt.paid_at).toLocaleDateString("en-NG") : ""}</p>
            <p className="mt-1 text-xs text-text-secondary">Students covered: {receipt.included.join(", ") || "Details unavailable"}</p>
          </div>
          {receipt.url ? <Link className="font-semibold text-primary" href={receipt.url} target="_blank">Open receipt</Link> : <span className="text-text-muted">Receipt unavailable</span>}
        </div>
      ))}
    </section>
  );
}
