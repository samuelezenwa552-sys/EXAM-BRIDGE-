import ApplyAsAgentForm from "@/components/referral/ApplyAsAgentForm";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { getReferralSettings } from "@/lib/data/referral/settings";

export const dynamic = "force-dynamic";

export default async function ApplyAgentPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const settings = await getReferralSettings();
  const applicationsAvailable = settings.enabled && settings.agentsEnabled && settings.agentApplicationsOpen;

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-lg">
      <h1 className="font-heading text-2xl font-bold text-text-primary">
        Apply as an agent
      </h1>
      {applicationsAvailable ? <ApplyAsAgentForm /> : <div role="status" className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm font-medium leading-relaxed text-amber-900">This offer is no longer available for now. Please check back later.</div>}
    </div>
  );
}
