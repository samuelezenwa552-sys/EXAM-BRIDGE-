import type { Metadata } from "next";
import Link from "next/link";
import Logo from "@/components/brand/Logo";
import { Suspense } from "react";
import RegisterForm from "@/components/student/RegisterForm";
import { listSubjectsForPicker } from "@/lib/data/student/mySubjects";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "Create Account",
  description: "Register free to start preparing for JAMB & WAEC.",
  path: "/register",
});

export default async function RegisterPage() {
  const subjects = await listSubjectsForPicker();
  return (
    <div className="min-h-screen w-full flex items-center justify-center px-4 py-10 bg-gradient-to-br from-primary-dark via-primary to-accent-dark">
      <div className="w-full max-w-[420px] rounded-2xl bg-surface shadow-elevated border border-border p-6 sm:p-8 space-y-5">
        <div className="flex flex-col items-center text-center gap-2">
          <Logo size={72} />
          <p className="font-heading font-bold text-primary text-lg">Exam Bridge</p>
          <h1 className="font-heading text-xl font-bold text-text-primary mt-1">
            Create your account
          </h1>
          <div className="rounded-xl border-2 border-primary/20 bg-gradient-to-r from-emerald-50 to-amber-50 px-4 py-3 shadow-sm">
            <p className="text-sm sm:text-base font-extrabold text-primary-dark">
              Free to start. Subscribe when you are ready.
            </p>
            <p className="mt-1 text-xs font-semibold text-text-secondary">
              Registration has two steps: your details, then your JAMB/WAEC subjects.
            </p>
          </div>
        </div>
        <Suspense fallback={null}><RegisterForm subjects={subjects} /></Suspense>
        <p className="text-center text-sm text-text-muted">
          Want to earn as an agent? <a href="/register/agent" className="text-primary font-medium">Apply here</a>. Already have an account?{" "}
          <Link href="/login" className="text-primary font-semibold hover:underline">
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}
