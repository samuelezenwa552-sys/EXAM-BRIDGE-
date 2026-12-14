import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import Logo from "@/components/brand/Logo";
import Button from "@/components/ui/Button";
import { pageMeta } from "@/lib/seo";
import ExamBridgeHowItWorks from "@/components/landing/ExamBridgeHowItWorks";
import { getPublicSettings } from "@/lib/data/student/settings";

export const metadata: Metadata = pageMeta({
  title: "Exam Bridge — Ace JAMB & WAEC with Focused Practice",
  description:
    "Video lessons, PDF study notes, and CBT practice for JAMB and WAEC. Built for Nigerian students.",
  path: "/",
});

export const dynamic = "force-dynamic";

function AcademicMark() {
  return (
    <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-200 bg-white text-emerald-700 shadow-md shadow-emerald-900/10">
      <svg viewBox="0 0 24 24" fill="none" className="h-7 w-7" aria-hidden="true">
        <path d="m2.5 9 9.5-5 9.5 5-9.5 5-9.5-5Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M6.5 11.2v4.1c3.4 2.6 7.6 2.6 11 0v-4.1M21.5 9v6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    </div>
  );
}

function FeatureIcon({ kind }: { kind: "video" | "pdf" | "cbt" }) {
  if (kind === "video") {
    return (
      <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-white text-red-600 shadow-inner">
        <svg viewBox="0 0 24 24" fill="none" className="h-9 w-9" aria-hidden="true">
          <rect x="3" y="5" width="18" height="14" rx="3" fill="currentColor" />
          <path d="m10 8.5 5.5 3.5-5.5 3.5v-7Z" fill="white" />
        </svg>
        <span className="absolute -right-1 -top-1 h-3.5 w-3.5 rounded-full border-2 border-white bg-red-500" />
      </div>
    );
  }
  if (kind === "pdf") {
    return (
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white text-amber-700 shadow-inner">
        <svg viewBox="0 0 24 24" fill="none" className="h-9 w-9" aria-hidden="true">
          <path d="M6 2.8h8l4.5 4.5v13.9H6a2 2 0 0 1-2-2V4.8a2 2 0 0 1 2-2Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M14 3v5h5M7.5 13h9M7.5 16.5h6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M8 10.2h3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </div>
    );
  }
  return (
    <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white text-sky-700 shadow-inner">
      <svg viewBox="0 0 24 24" fill="none" className="h-9 w-9" aria-hidden="true">
        <rect x="2.8" y="3.5" width="18.4" height="13" rx="2" stroke="currentColor" strokeWidth="1.8" />
        <path d="M8 20.5h8M12 16.8v3.7M7.5 8.5h9M7.5 11.8h6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    </div>
  );
}

export default async function LandingPage() {
  const pricing = await getPublicSettings();
  const firstPrice = Number(pricing.subscription_price || 0);
  const renewalPrice = Number(pricing.subsequent_subscription_price || 0);
  const features = [
    {
      kind: "video" as const,
      eyebrow: "COMING SOON",
      title: "Video lessons",
      body: "Quality video lessons are coming soon.",
      accent: "bg-gradient-to-br from-red-600 via-rose-600 to-red-700 text-white",
    },
    {
      kind: "pdf" as const,
      eyebrow: "STUDY ANYWHERE",
      title: "Read PDF study notes",
      body: "Clear study notes for focused revision, online or offline.",
      accent: "bg-gradient-to-br from-amber-300 via-yellow-200 to-orange-200 text-amber-950",
    },
    {
      kind: "cbt" as const,
      eyebrow: "TEST YOURSELF",
      title: "Take real CBT practice",
      body: "Timed practice to test what you know.",
      accent: "bg-gradient-to-br from-sky-600 via-blue-600 to-indigo-700 text-white",
    },
  ];

  const steps = [
    { n: "01", title: "Register", body: "Create a free student account in minutes.", tint: "bg-emerald-100 text-emerald-800" },
    { n: "02", title: "Subscribe", body: "Activate access with a simple bank transfer.", tint: "bg-amber-100 text-amber-800" },
    { n: "03", title: "Learn & Practice", body: "Read notes, practise CBT, and watch videos as we release them.", tint: "bg-sky-100 text-sky-800" },
  ];

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "EducationalOrganization",
    name: "Exam Bridge",
    description: "Exam preparation platform for JAMB and WAEC students.",
    url: process.env.NEXT_PUBLIC_SITE_URL || "https://exam-bridge-one.vercel.app",
    logo: `${process.env.NEXT_PUBLIC_SITE_URL || "https://exam-bridge-one.vercel.app"}/logo.png`,
    sameAs: [] as string[],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <main className="min-h-screen overflow-hidden bg-gradient-to-b from-emerald-50 via-background to-emerald-50/70">
        {/* Header */}
        <header className="sticky top-0 z-30 border-b border-emerald-900/10 bg-white/95 backdrop-blur">
          <div className="mx-auto flex h-[68px] max-w-6xl items-center justify-between gap-3 px-4">
            <Link href="/" aria-label="Exam Bridge home" className="flex items-center gap-2">
              <Logo size={42} />
              <span className="hidden font-heading text-base font-extrabold tracking-tight text-emerald-900 sm:inline">
                Exam Bridge
              </span>
            </Link>
            <Link href="/login" className="shrink-0">
              <Button size="sm" className="min-w-[104px] font-bold shadow-sm">
                Login
              </Button>
            </Link>
          </div>
        </header>

        {/* Hero introduction */}
        <section className="mx-auto max-w-4xl px-4 pb-8 pt-8 text-center sm:pb-10 sm:pt-12">
          <AcademicMark />
          <p className="mb-3 text-xs font-extrabold uppercase tracking-[0.22em] text-emerald-700 sm:text-sm">
            Learn • Prepare • Succeed
          </p>
          <div className="mx-auto max-w-3xl rounded-[2rem] border border-emerald-100 bg-white/90 px-5 py-7 shadow-xl shadow-emerald-950/5 sm:px-10 sm:py-9">
            <h1 className="font-heading text-3xl font-extrabold leading-tight tracking-tight text-emerald-950 sm:text-4xl md:text-5xl">
              Ace JAMB Academy with focused practice
            </h1>
            <p className="mx-auto mt-4 max-w-2xl rounded-2xl bg-emerald-50 px-4 py-4 text-base font-semibold leading-relaxed text-slate-700 sm:text-lg">
              Video lessons, PDF and real CBT practice built for Nigerian students preparing for JAMB and WAEC.
            </p>
            <div className="mt-6 flex justify-center">
              <Link href="/register" className="w-full sm:w-auto">
                <Button fullWidth className="min-h-[50px] px-10 text-base font-bold shadow-lg shadow-emerald-900/15 sm:w-auto">
                  Register
                </Button>
              </Link>
            </div>
          </div>
        </section>

        {/* Keep the existing hero artwork unchanged */}
        <section className="mx-auto w-full max-w-6xl px-0 sm:px-4">
          <div className="relative aspect-[16/9] w-full overflow-hidden bg-primary-dark shadow-card sm:rounded-3xl">
            <Image
              src="/images/landing-hero.png"
              alt="Students preparing with Exam Bridge"
              fill
              className="object-cover"
              priority
              sizes="100vw"
            />
          </div>
        </section>

        {/* What we do */}
        <section className="mx-auto max-w-6xl px-4 py-14 sm:py-16">
          <div className="mb-8 text-center">
            <p className="mb-2 text-xs font-extrabold uppercase tracking-[0.2em] text-emerald-700">
              Your learning toolkit
            </p>
            <h2 className="font-heading text-3xl font-extrabold tracking-tight text-emerald-950 sm:text-4xl">
              What We Do
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-text-secondary sm:text-base">
              The tools and resources to help you prepare with confidence.
            </p>
          </div>
          <div className="grid gap-5 sm:grid-cols-3">
            {features.map((feature) => (
              <article
                key={feature.title}
                className={`rounded-3xl border border-white/50 p-6 shadow-xl shadow-slate-900/10 transition-transform duration-200 hover:-translate-y-1 ${feature.accent}`}
              >
                <div className="mb-5 flex items-start justify-between gap-3">
                  <FeatureIcon kind={feature.kind} />
                  <span className="rounded-full bg-white/90 px-3 py-1.5 text-[10px] font-extrabold tracking-[0.12em] text-slate-700">
                    {feature.eyebrow}
                  </span>
                </div>
                <h3 className="font-heading text-lg font-extrabold text-current">
                  {feature.title}
                </h3>
                <p className="mt-2 text-sm font-medium leading-relaxed text-current/85">
                  {feature.body}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* Animated how it works */}
        <ExamBridgeHowItWorks />

        {/* Closing statement */}
        <section className="px-4 py-14 text-center sm:py-16">
          <div className="mx-auto max-w-3xl rounded-[2rem] border border-emerald-100 bg-white px-6 py-9 shadow-lg shadow-emerald-950/5 sm:px-10">
            <p className="font-heading text-2xl font-extrabold leading-tight text-emerald-800 sm:text-3xl md:text-4xl">
              Better students. Brighter futures.
            </p>
            <p className="mt-3 text-sm font-medium text-slate-500">
              Prepare with purpose. Progress with confidence.
            </p>
          </div>
        </section>

        {/* Subscription pricing */}
        <section className="border-t border-emerald-900/10 bg-gradient-to-br from-emerald-50 via-white to-amber-50 px-4 py-12">
          <div className="mx-auto max-w-4xl rounded-3xl border border-emerald-100 bg-white p-6 text-center shadow-lg shadow-emerald-950/5 sm:p-8">
            <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-emerald-700">Simple, transparent pricing</p>
            <h2 className="mt-2 font-heading text-2xl font-extrabold text-emerald-950 sm:text-3xl">Subscription plans</h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl bg-emerald-50 p-5"><p className="text-sm font-semibold text-emerald-900">First subscription</p><p className="mt-1 text-3xl font-extrabold text-emerald-800">₦{firstPrice.toLocaleString("en-NG")}</p></div>
              <div className="rounded-2xl bg-amber-50 p-5"><p className="text-sm font-semibold text-amber-900">Subsequent subscriptions</p><p className="mt-1 text-3xl font-extrabold text-amber-800">₦{renewalPrice.toLocaleString("en-NG")}</p></div>
            </div>
            <p className="mt-4 text-xs text-text-muted">Subscription amounts are set by ExamBridge administration and may be updated.</p>
          </div>
        </section>

        {/* Minimal footer */}
        <footer className="border-t border-emerald-900/10 bg-white">
          <div className="mx-auto flex max-w-6xl flex-col items-center gap-3 px-4 py-8 text-center">
            <Logo size={42} />
            <p className="font-heading text-lg font-extrabold tracking-tight text-emerald-900">
              Exam Bridge
            </p>
            <p className="text-xs font-bold tracking-wide text-emerald-700">
              Learn • Prepare • Succeed
            </p>
            <p className="mt-2 text-xs text-text-muted">
              © {new Date().getFullYear()} Exam Bridge
            </p>
          </div>
        </footer>
      </main>
    </>
  );
}
