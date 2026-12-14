import Link from "next/link";
import AgentRegisterForm from "@/components/referral/AgentRegisterForm";
import Logo from "@/components/brand/Logo";
import { getReferralSettings } from "@/lib/data/referral/settings";

export default async function AgentRegisterPage() {
  const settings = await getReferralSettings();
  const applicationsAvailable = settings.enabled && settings.agentsEnabled && settings.agentApplicationsOpen;
  return (
    <div className="min-h-screen bg-page flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <Logo size={56} className="mx-auto" />
          <h1 className="font-heading text-2xl font-bold text-text-primary">
            Independent Agent
          </h1>
          <p className="text-sm text-text-secondary">
            Promote Exam Bridge, earn commission when students you refer
            subscribe. No course access required. Admin approval required.
          </p>
        </div>
        {applicationsAvailable ? <AgentRegisterForm /> : <div role="status" className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm font-medium text-amber-900">This offer is no longer available for now. Please check back later.</div>}
        <p className="text-center text-sm text-text-secondary">
          Prefer to learn?{" "}
          <Link href="/register" className="text-primary font-medium">
            Register as a student
          </Link>
        </p>
      </div>
    </div>
  );
}
