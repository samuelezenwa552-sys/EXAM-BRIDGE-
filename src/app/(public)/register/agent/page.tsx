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
        <div className="rounded-3xl border-2 border-emerald-200 bg-gradient-to-br from-emerald-100 via-sky-50 to-amber-100 p-7 text-center shadow-xl space-y-4">
          <div className="text-sm font-black uppercase tracking-[0.22em] text-emerald-800">ExamBridge Partner Programme</div>
        <div className="text-center space-y-2">
          <Logo size={56} className="mx-auto" />
          <h1 className="font-heading text-3xl font-extrabold text-emerald-950">
            Independent Agent
          </h1>
          <p className="text-base font-semibold leading-relaxed text-emerald-900">
            Promote ExamBridge and earn commission when students you refer subscribe. No course access is required to become an agent. Admin approval is required.
          </p>
        </div>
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
