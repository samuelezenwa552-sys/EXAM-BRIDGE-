import Link from "next/link";
import Logo from "@/components/brand/Logo";

export default function AgentApplicationPendingPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-emerald-950 via-emerald-800 to-emerald-700 px-4 py-10">
      <section className="w-full max-w-lg rounded-3xl border border-white/70 bg-white p-7 text-center shadow-2xl sm:p-9">
        <Logo size={64} className="mx-auto" />
        <div className="mx-auto mt-5 flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-2xl text-amber-700">
          ✓
        </div>
        <h1 className="mt-4 text-2xl font-extrabold text-emerald-950">
          Application submitted
        </h1>
        <p className="mt-3 leading-relaxed text-slate-700">
          Your Independent Agent application has been received. If you just
          registered, please verify your email address first using the
          confirmation link sent to your inbox. After email verification, an
          administrator will still need to approve your agent application before
          agent tools are unlocked.
        </p>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <Link
            href="/subjects"
            className="rounded-xl bg-emerald-700 px-5 py-3 font-bold text-white hover:bg-emerald-800"
          >
            Browse subjects
          </Link>
          <Link
            href="/login"
            className="rounded-xl border-2 border-emerald-700 px-5 py-3 font-bold text-emerald-800 hover:bg-emerald-50"
          >
            Sign in
          </Link>
        </div>
      </section>
    </main>
  );
}
