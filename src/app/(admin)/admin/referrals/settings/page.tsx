import { getReferralSettings } from "@/lib/data/referral/settings";
import { saveReferralSettingsForm } from "@/lib/actions/referral/admin";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";

export const dynamic = "force-dynamic";

export default async function ReferralSettingsPage() {
  const s = await getReferralSettings();
  return (
    <div className="p-4 md:p-6 max-w-lg space-y-4">
      <h1 className="font-heading text-2xl font-bold">Referrer Management Settings</h1>
      <p className="text-sm text-text-secondary">Agents earn on a student’s first admin-approved subscription by default. Enable the repeat option only when you want renewals to earn commission too.</p>
      <form action={saveReferralSettingsForm} className="space-y-4 rounded-2xl border border-border bg-surface p-4">
        {(
          [
            ["referral_enabled", "Programme enabled", s.enabled],
            ["referral_students_enabled", "Student referrals", s.studentsEnabled],
            ["referral_agents_enabled", "Agent programme", s.agentsEnabled],
            [
              "referral_agent_applications_open",
              "Agent applications open",
              s.agentApplicationsOpen,
            ],
            [
              "referral_min_withdrawal_enabled",
              "Min withdrawal enabled",
              s.minWithdrawalEnabled,
            ],
            [
              "referral_min_referrals_enabled",
              "Min successful referrals enabled",
              s.minReferralsEnabled,
            ],
            [
              "referral_partial_payouts_allowed",
              "Partial payouts allowed",
              s.partialPayoutsAllowed,
            ],
            [
              "referral_bulk_payouts_enabled",
              "Bulk payouts enabled",
              s.bulkPayoutsEnabled,
            ],
            [
              "referral_repeat_subscription_commission_enabled",
              "Pay commission on subsequent subscriptions (OFF by default)",
              s.repeatSubscriptionCommissionEnabled,
            ],
          ] as const
        ).map(([name, label, checked]) => (
          <label key={name} className="flex items-center gap-2 text-sm">
            <input type="checkbox" name={name} defaultChecked={checked} />
            {label}
          </label>
        ))}
        <Input
          name="referral_commission_naira"
          type="number"
          label="Commission per success (₦)"
          defaultValue={String(s.commissionNaira)}
        />
        <Input
          name="referral_min_withdrawal_naira"
          type="number"
          label="Min withdrawal amount (₦)"
          defaultValue={String(s.minWithdrawalNaira)}
        />
        <Input
          name="referral_min_referrals_count"
          type="number"
          label="Min successful referrals"
          defaultValue={String(s.minReferralsCount)}
        />
        <Button type="submit">Save settings</Button>
      </form>
    </div>
  );
}
