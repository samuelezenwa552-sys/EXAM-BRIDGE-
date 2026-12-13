import Link from "next/link";
import AgentRegisterForm from "@/components/referral/AgentRegisterForm";
import Logo from "@/components/brand/Logo";

export default function AgentRegisterPage() {
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-emerald-50 via-white to-amber-50 p-4 sm:p-6">
      <div className="pointer-events-none absolute -left-24 top-10 h-64 w-64 rounded-full bg-emerald-200/50 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-20 h-72 w-72 rounded-full bg-amber-200/40 blur-3xl" />
      <div className="relative w-full max-w-md space-y-5">
        <div className="rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-800 via-emerald-700 to-teal-700 px-5 py-7 text-center text-white shadow-xl shadow-emerald-950/15 sm:px-7">
          <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-2xl border border-white/30 bg-white/95 shadow-lg">
            <Logo size={64} />
          </div>
          <p className="mb-2 text-[10px] font-extrabold uppercase tracking-[0.24em] text-emerald-100">
            Join the Exam Bridge team
          </p>
          <h1 className="font-heading text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl">
            Become an Independent Agent
          </h1>
          <p className="mx-auto mt-3 max-w-sm text-sm font-medium leading-relaxed text-emerald-50 sm:text-base">
            Promote Exam Bridge and earn commission when students you refer subscribe. No course access required. Admin approval is required.
          </p>
          <div className="mx-auto mt-5 h-1 w-14 rounded-full bg-amber-300" />
        </div>
        <div className="rounded-3xl border border-amber-200/80 bg-white/95 p-1 shadow-lg shadow-emerald-950/5">
          <AgentRegisterForm />
        </div>
        <p className="text-center text-sm font-medium text-emerald-900/75">
          Prefer to learn?{" "}
          <Link href="/register" className="font-bold text-emerald-800 underline-offset-4 hover:underline">
            Register as a student
          </Link>
        </p>
      </div>
    </main>
  );
}
