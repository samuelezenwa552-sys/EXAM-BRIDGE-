import { getMyReferralDashboard } from "@/lib/actions/referral/core";
import ReferralDashboardClient from "@/components/referral/ReferralDashboardClient";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function AgentDashboardPage() {
  const data = await getMyReferralDashboard();
  if ("error" in data) {
    if (data.error === "Not signed in") redirect("/login");
    return (
      <div className="p-6">
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          {data.error}. If you just registered, your application may still be
          pending admin approval.
        </div>
      </div>
    );
  }
  const pending = data.profile.status === "pending";
  const rejected = data.profile.status === "rejected";
  const suspended = data.profile.status === "suspended";
  return (
    <div>
      {(pending || rejected || suspended) && (
        <div className="mx-4 mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          {pending &&
            "Your independent agent application is awaiting admin approval. You can submit your bank details for verification, but your referral code and link will appear only after approval."}
          {rejected && "Your agent application was rejected."}
          {suspended && "Your agent account is suspended."}
        </div>
      )}
      <ReferralDashboardClient data={data} />
    </div>
  );
}
