import { getMyReferralDashboard } from "@/lib/actions/referral/core";
import ReferralDashboardClient from "@/components/referral/ReferralDashboardClient";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function ReferralsPage() {
  const data = await getMyReferralDashboard();
  if ("error" in data) {
    if (data.error === "Not signed in") redirect("/login");
    return (
      <div className="p-6">
        <p className="text-text-secondary">{data.error}</p>
      </div>
    );
  }
  return <ReferralDashboardClient data={data} />;
}
