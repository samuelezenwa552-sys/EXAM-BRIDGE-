import { getReferrerAdminDetail } from "@/lib/data/referral/admin";
import { formatNaira } from "@/lib/data/referral/money";
import PayoutPanel from "@/components/referral/PayoutPanel";
import BankChangeReview from "@/components/referral/BankChangeReview";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import AgentStatusButtons from "@/components/referral/AgentStatusButtons";

export const dynamic = "force-dynamic";

export default async function AdminReferrerDetailPage({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  const { userId } = await params;
  const detail = await getReferrerAdminDetail(userId);
  const supabase = await createClient();
  const { data: bankRequest } = await supabase.from("referral_bank_change_requests").select("id,status,proposed_bank_name,proposed_account_number,proposed_account_name,created_at").eq("user_id", userId).eq("status", "pending").order("created_at", { ascending: false }).limit(1).maybeSingle();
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
          {prof?.full_name || "Referrer"}
        </h1>
        <p className="text-sm text-text-secondary">
          {prof?.email} · {prof?.phone || "no phone"}
        </p>
        <p className="text-xs text-text-muted mt-1 capitalize">
          {detail.profile.account_type} · {detail.profile.status} ·{" "}
          {detail.profile.status === "active" ? detail.profile.referral_code : "Referral code hidden until approval"}
        </p>
        {detail.profile.account_type === "agent" && (
          <div className="mt-3">
            <p className="mb-2 text-sm font-semibold">Application decision</p>
            <AgentStatusButtons userId={userId} />
          </div>
        )}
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

      {bankRequest && <section className="rounded-xl border-2 border-amber-300 bg-amber-50 p-4 text-sm space-y-2"><h2 className="font-bold text-amber-950">Bank account awaiting verification</h2><p>Bank: {bankRequest.proposed_bank_name}</p><p>Account number: {bankRequest.proposed_account_number}</p><p>Account name: {bankRequest.proposed_account_name}</p><BankChangeReview requestId={bankRequest.id} status={bankRequest.status} /></section>}

      <PayoutPanel
        userId={userId}
        unpaid={detail.unpaid.map((c) => ({
          id: c.id,
          amount_kobo: Number(c.amount_kobo),
          referred_user_id: c.referred_user_id,
          created_at: c.created_at,
          referred_student_name: (c as typeof c & { referred_student?: { full_name?: string; email?: string } | null }).referred_student?.full_name || (c as typeof c & { referred_student?: { email?: string } | null }).referred_student?.email || "Referred student",
        }))}
      />

      <div className="rounded-xl border border-border bg-surface p-4">
        <h2 className="font-heading font-semibold mb-2">All commissions</h2>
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
