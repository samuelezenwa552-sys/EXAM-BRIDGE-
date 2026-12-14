"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveReferralSettings } from "@/lib/actions/referral/admin";
import { useToast } from "@/components/ui/Toast";
import Button from "@/components/ui/Button";

type Settings = {
  enabled: boolean; studentsEnabled: boolean; agentsEnabled: boolean;
  agentApplicationsOpen: boolean; minWithdrawalEnabled: boolean;
  minReferralsEnabled: boolean; partialPayoutsAllowed: boolean;
  bulkPayoutsEnabled: boolean; subsequentSubscriptionCommission: boolean;
  commissionNaira: number; minWithdrawalNaira: number; minReferralsCount: number;
};

const toggles: Array<[keyof Settings, string]> = [
  ["enabled", "Programme enabled"], ["studentsEnabled", "Student referrals"],
  ["agentsEnabled", "Agent programme"], ["agentApplicationsOpen", "Agent applications open"],
  ["minWithdrawalEnabled", "Minimum withdrawal enabled"],
  ["minReferralsEnabled", "Minimum successful referrals enabled"],
  ["partialPayoutsAllowed", "Partial payouts allowed"],
  ["bulkPayoutsEnabled", "Bulk payouts enabled"],
  ["subsequentSubscriptionCommission", "Pay commission on subsequent subscriptions (OFF by default)"],
];

export default function ReferralSettingsForm({ settings }: { settings: Settings }) {
  const [values, setValues] = useState(settings);
  const [pending, startTransition] = useTransition();
  const { showToast } = useToast();
  const router = useRouter();
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData();
    const keys: Record<string, keyof Settings> = {
      referral_enabled: "enabled", referral_students_enabled: "studentsEnabled",
      referral_agents_enabled: "agentsEnabled", referral_agent_applications_open: "agentApplicationsOpen",
      referral_min_withdrawal_enabled: "minWithdrawalEnabled", referral_min_referrals_enabled: "minReferralsEnabled",
      referral_partial_payouts_allowed: "partialPayoutsAllowed", referral_bulk_payouts_enabled: "bulkPayoutsEnabled",
      referral_subsequent_subscription_commission: "subsequentSubscriptionCommission",
    };
    for (const [name, key] of Object.entries(keys)) if (values[key]) form.set(name, "on");
    form.set("referral_commission_naira", String(values.commissionNaira));
    form.set("referral_min_withdrawal_naira", String(values.minWithdrawalNaira));
    form.set("referral_min_referrals_count", String(values.minReferralsCount));
    startTransition(async () => {
      const result = await saveReferralSettings(form);
      if (result?.error) showToast(result.error, "error");
      else { showToast("Referral settings saved successfully.", "success"); router.refresh(); }
    });
  }
  return <form onSubmit={submit} className="space-y-4 rounded-2xl border border-border bg-surface p-4 sm:p-5">
    {toggles.map(([key, label]) => <label key={String(key)} className="flex items-start gap-3 rounded-xl p-2 text-sm font-medium text-text-primary hover:bg-primary-light/30">
      <input type="checkbox" checked={Boolean(values[key])} onChange={(e) => setValues((old) => ({ ...old, [key]: e.target.checked }))} className="mt-0.5 h-5 w-5 accent-emerald-700" />
      <span>{label}</span>
    </label>)}
    <div className="grid gap-4 border-t border-border pt-4">
      <label className="block text-sm font-medium">Agent reward per successful student subscription (₦)<input type="number" min="0" value={values.commissionNaira} onChange={(e) => setValues((old) => ({ ...old, commissionNaira: Math.max(0, Number(e.target.value)) }))} className="mt-1 h-12 w-full rounded-xl border border-border bg-white px-4" /><span className="mt-1 block text-xs text-text-muted">This amount is used across referral links, agent dashboards and new commission credits.</span></label>
      <label className="block text-sm font-medium">Minimum withdrawal amount (₦)<input type="number" min="0" value={values.minWithdrawalNaira} onChange={(e) => setValues((old) => ({ ...old, minWithdrawalNaira: Math.max(0, Number(e.target.value)) }))} className="mt-1 h-12 w-full rounded-xl border border-border bg-white px-4" /></label>
      <label className="block text-sm font-medium">Minimum successful referrals<input type="number" min="0" value={values.minReferralsCount} onChange={(e) => setValues((old) => ({ ...old, minReferralsCount: Math.max(0, Number(e.target.value)) }))} className="mt-1 h-12 w-full rounded-xl border border-border bg-white px-4" /></label>
    </div>
    <Button type="submit" loading={pending}>Save settings</Button>
  </form>;
}
