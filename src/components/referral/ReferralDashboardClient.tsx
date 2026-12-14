"use client";

import { useState, useTransition } from "react";
import {
  requestWithdrawal,
  updateMyBankDetails,
} from "@/lib/actions/referral/core";
import { formatNaira } from "@/lib/data/referral/money";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";

type Props = {
  data: {
    code: string;
    link: string;
    profile: {
      bank_name?: string | null;
      account_number?: string | null;
      account_name?: string | null;
      status?: string;
      account_type?: string;
    };
    stats: {
      totalReferred: number;
      successful: number;
      pendingSubs: number;
      unpaidKobo: number;
      paidKobo: number;
      earnedKobo: number;
    };
    referrals: Array<{ id: string; status: string; created_at: string }>;
    commissions: Array<{
      id: string;
      amount_kobo: number;
      status: string;
      created_at: string;
    }>;
    payouts: Array<{
      id: string;
      reference: string;
      amount_kobo: number;
      status: string;
      completed_at?: string | null;
      transaction_ref?: string | null;
    }>;
    withdrawals: Array<{
      id: string;
      amount_kobo: number;
      status: string;
      created_at: string;
    }>;
    settings: { commissionNaira: number; enabled?: boolean; agentsEnabled?: boolean; studentsEnabled?: boolean; subsequentSubscriptionCommission?: boolean; minWithdrawalEnabled?: boolean; minWithdrawalNaira?: number; minReferralsEnabled?: boolean; minReferralsCount?: number };
  };
};

export default function ReferralDashboardClient({ data }: Props) {
  const [copied, setCopied] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [bankName, setBankName] = useState(data.profile.bank_name || "");
  const [accountNumber, setAccountNumber] = useState(
    data.profile.account_number || ""
  );
  const [accountName, setAccountName] = useState(data.profile.account_name || "");
  const isPendingAgent = data.profile.account_type === "agent" && data.profile.status === "pending";
  const isApprovedAgent = data.profile.account_type !== "agent" || data.profile.status === "active";
  const programmeAvailable = data.settings.enabled !== false && isApprovedAgent && (data.profile.account_type === "agent" ? data.settings.agentsEnabled !== false : data.settings.studentsEnabled !== false);

  function copyLink() {
    void navigator.clipboard.writeText(data.link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function share() {
    if (navigator.share) {
      void navigator.share({ url: data.link });
    } else {
      copyLink();
    }
  }

  return (
    <div className="space-y-6 p-4 md:p-6 max-w-3xl mx-auto">
      {isPendingAgent && <div role="status" className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm font-medium leading-relaxed text-amber-900">Your independent agent application is awaiting admin approval. You can submit your bank details for verification, but your referral code and link will appear only after approval.</div>}
      {isApprovedAgent && !programmeAvailable && <div role="status" className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm font-medium leading-relaxed text-amber-900">The referral programme is currently unavailable. Your account and previous referral records remain safe. Please check back later when the programme resumes.</div>}
      <div>
        <h1 className="font-heading text-2xl font-bold text-text-primary">
          Referrals
        </h1>
        <p className="text-sm text-text-secondary mt-1">
          Earn ₦{data.settings.commissionNaira} for every student who registers
          with your link and gets their {data.settings.subsequentSubscriptionCommission ? "qualifying subscription" : "first subscription"} approved.
        </p>
      </div>

      {programmeAvailable && <div className="rounded-2xl border border-border bg-surface p-4 space-y-3">
        <p className="text-xs font-medium text-text-muted uppercase tracking-wide">
          Your referral code
        </p>
        <p className="font-heading text-2xl font-bold text-primary tracking-wider">
          {data.code}
        </p>
        <p className="text-xs text-text-secondary break-all">{data.link}</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={copyLink}>
            {copied ? "Copied" : "Copy link"}
          </Button>
          <Button type="button" variant="secondary" onClick={share}>
            Share
          </Button>
        </div>
      </div>}

      {programmeAvailable && <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {[
          { label: "Referred", value: data.stats.totalReferred },
          { label: "Successful", value: data.stats.successful },
          { label: "Pending sub", value: data.stats.pendingSubs },
          { label: "Earned", value: formatNaira(data.stats.earnedKobo) },
          { label: "Unpaid", value: formatNaira(data.stats.unpaidKobo) },
          { label: "Paid", value: formatNaira(data.stats.paidKobo) },
        ].map((s) => (
          <div
            key={s.label}
            className="rounded-xl border border-border bg-primary-light/40 p-3"
          >
            <p className="text-[11px] text-text-muted uppercase">{s.label}</p>
            <p className="font-heading font-bold text-text-primary text-lg">
              {s.value}
            </p>
          </div>
        ))}
      </div>}

      <div className="rounded-2xl border border-border bg-surface p-4 space-y-3">
        <h2 className="font-heading font-semibold text-text-primary">
          Bank details (for payouts)
        </h2>
        <Input
          label="Bank name"
          value={bankName}
          onChange={(e) => setBankName(e.target.value)}
        />
        <Input
          label="Account number"
          value={accountNumber}
          onChange={(e) => setAccountNumber(e.target.value)}
        />
        <Input
          label="Account name"
          value={accountName}
          onChange={(e) => setAccountName(e.target.value)}
        />
        <Button
          type="button"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await updateMyBankDetails({
                bankName,
                accountNumber,
                accountName,
              });
              setMsg(r.error || "Bank details saved");
            })
          }
        >
          Save bank details
        </Button>
      </div>

      {isApprovedAgent && <div className="rounded-2xl border border-border bg-surface p-4 space-y-3">
        <h2 className="font-heading font-semibold">Withdraw</h2>
        <p className="text-sm text-text-secondary">
          Available: {formatNaira(data.stats.unpaidKobo)}
        </p>
        {data.settings.minWithdrawalEnabled && <p className="text-xs font-medium text-amber-800">Minimum withdrawal: ₦{Number(data.settings.minWithdrawalNaira || 0).toLocaleString()}</p>}
        {data.settings.minReferralsEnabled && <p className="text-xs font-medium text-amber-800">Minimum successful referrals required: {data.settings.minReferralsCount}</p>}
        <Button
          type="button"
          disabled={pending || data.stats.unpaidKobo <= 0}
          onClick={() =>
            start(async () => {
              const r = await requestWithdrawal();
              setMsg(r.error || "Withdrawal requested — admin will process it");
            })
          }
        >
          Request withdrawal
        </Button>
        {msg && <p className="text-sm text-text-secondary">{msg}</p>}
      </div>}

      {isApprovedAgent && <div className="rounded-2xl border border-border bg-surface p-4">
        <h2 className="font-heading font-semibold mb-3">Commissions</h2>
        {data.commissions.length === 0 ? (
          <p className="text-sm text-text-muted">No commissions yet.</p>
        ) : (
          <ul className="space-y-2">
            {data.commissions.map((c) => (
              <li
                key={c.id}
                className="flex justify-between text-sm border-b border-border/60 pb-2"
              >
                <span className="capitalize text-text-secondary">{c.status}</span>
                <span className="font-medium">{formatNaira(c.amount_kobo)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>}

      {isApprovedAgent && <div className="rounded-2xl border border-border bg-surface p-4">
        <h2 className="font-heading font-semibold mb-3">Payout history</h2>
        {data.payouts.length === 0 ? (
          <p className="text-sm text-text-muted">No payouts yet.</p>
        ) : (
          <ul className="space-y-2">
            {data.payouts.map((p) => (
              <li key={p.id} className="text-sm border-b border-border/60 pb-2">
                <div className="flex justify-between">
                  <span className="font-medium">{p.reference}</span>
                  <span>{formatNaira(p.amount_kobo)}</span>
                </div>
                <p className="text-xs text-text-muted capitalize">
                  {p.status}
                  {p.transaction_ref ? ` · ${p.transaction_ref}` : ""}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>}
    </div>
  );
}
