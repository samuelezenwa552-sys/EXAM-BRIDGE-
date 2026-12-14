import { getReferralSettings } from "@/lib/data/referral/settings";
import ReferralSettingsForm from "@/components/admin/ReferralSettingsForm";

export const dynamic = "force-dynamic";

export default async function ReferralSettingsPage() {
  const settings = await getReferralSettings();
  return <div className="max-w-2xl space-y-4 p-4 md:p-6">
    <div><h1 className="font-heading text-2xl font-bold">Referral settings</h1><p className="mt-1 text-sm text-text-secondary">Control programme availability, agent applications, commissions and payout requirements.</p></div>
    <ReferralSettingsForm settings={settings} />
  </div>;
}
