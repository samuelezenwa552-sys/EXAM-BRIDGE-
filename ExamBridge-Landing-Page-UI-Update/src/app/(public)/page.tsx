import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import Logo from "@/components/brand/Logo";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "Exam Bridge — Ace JAMB & WAEC with Focused Practice",
  description:
    "Video lessons, PDF study notes, and CBT practice for JAMB and WAEC. Built for Nigerian students.",
  path: "/",
});

export const dynamic = "force-dynamic";

type FeatureIconName = "video" | "pdf" | "cbt";

function AcademicMark() {
  return (
    <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-200 bg-white text-emerald-800 shadow-[0_8px_24px_rgba(6,78,59,0.12)] ring-4 ring-emerald-100/70">
      <svg viewBox="0 0 48 48" className="h-8 w-8" fill="none" aria-hidden="true">
        <path d="M7 19.5 24 10l17 9.5L24 29 7 19.5Z" fill="currentColor" opacity=".16" />
        <path d="M7 19.5 24 10l17 9.5L24 29 7 19.5Z" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" />
        <path d="M14 24v8.2c5.9 4.5 14.1 4.5 20 0V24M41 20v11" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M19 37h10" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    </div>
  );
}

function FeatureIcon({ name }: { name: FeatureIconName }) {
  if (name === "video") {
    return (
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 ring-1 ring-rose-100">
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-rose-600 text-white shadow-md shadow-rose-600/25">
          <svg viewBox="0 0 24 24" className="ml-0.5 h-5 w-5" fill="currentColor" aria-hidden="true">
            <path d="M8 5.8c0-.8.9-1.3 1.6-.9l9.1 5.2a1 1 0 0 1 0 1.8l-9.1 5.2c-.7.4-1.6-.1-1.6-.9V5.8Z" />
          </svg>
        </div>
      </div>
    );
  }

  if (name === "pdf") {
    return (
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 ring-1 ring-amber-100">
        <div className="relative flex h-10 w-8 items-center justify-center rounded-md border-2 border-amber-600 bg-white text-[10px] font-extrabold tracking-wide text-rose-600 shadow-sm">
          PDF
          <span className="absolute -right-1 -top-1 h-3 w-3 rounded-sm border border-amber-500 bg-amber-200" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-50 ring-1 ring-sky-100">
      <svg viewBox="0 0 48 48" className="h-9 w-9 text-sky-700" fill="none" aria-hidden="true">
        <rect x="5" y="8" width="38" height="26" rx="4" fill="currentColor" opacity=".12" />
        <rect x="5" y="8" width="38" height="26" rx="4" stroke="currentColor" strokeWidth="2.5" />
        <path d="M18 41h12M24 34v7" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        <path d="m21 16 9 5-9 5v-10Z" fill="currentColor" />
      </svg>
    </div>
  );
}

function StepIcon({ step }: { step: string }) {
  const paths: Record<string, string> = {
    "1": "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21a8 8 0 0 1 16 0",
    "2": "M3 7h18v13H3zM7 11h10M7 15h6M8 3h8",
    "3": "m5 12 4 4L19 6M4 4h7M4 20h16",
  };
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[step]} />
    </svg>
  );
}

export default function LandingPage() {
  const features: { icon: FeatureIconName; title: string; body: string; tone: string }[] = [
    {
      icon: "video",
      title: "Video lessons coming soon",
      body: "We are preparing quality video lessons. PDFs, documents, and CBT practice are available now.",
      tone: "border-rose-100",
    },
    {
      icon: "pdf",
      title: "Read PDF study notes",
      body: "Structured notes for revision — online or downloaded offline.",
      tone: "border-amber-100",
    },
    {
      icon: "cbt",
      title: "Take real CBT practice",
      body: "Timed exams with scoring so you know where you stand.",
      tone: "border-sky-100",
    },
  ];

  const steps = [
    { n: "1", title: "Register", body: "Create a free student account in minutes.", tone: "bg-emerald-50 text-emerald-800" },
    { n: "2", title: "Subscribe", body: "Activate access with a simple bank transfer.", tone: "bg-amber-50 text-amber-800" },
    { n: "3", title: "Learn & Practice", body: "Read notes, practise CBT, and watch videos as we release them.", tone: "bg-sky-50 text-sky-800" },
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
      <div className="min-h-screen overflow-hidden bg-[#e9fff0] text-emerald-950">
        {/* Header: keep the welcome page focused on sign-in. */}
        <header className="sticky top-0 z-30 border-b border-emerald-100 bg-white/95 shadow-[0_3px_18px_rgba(6,78,59,0.06)] backdrop-blur">
          <div className="mx-auto flex h-[72px] max-w-6xl items-center justify-between gap-3 px-4 sm:h-20 sm:px-6">
            <Link href="/" aria-label="Exam Bridge home" className="flex items-center">
              <Logo size={48} />
              <span className="ml-2 hidden font-heading text-lg font-extrabold tracking-tight text-emerald-900 sm:inline">Exam Bridge</span>
            </Link>
            <Link
              href="/login"
              className="rounded-xl px-5 py-3 text-base font-extrabold tracking-wide text-emerald-900 transition hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-200 sm:px-7 sm:text-lg"
            >
              Login
            </Link>
          </div>
        </header>

        {/* Hero */}
        <section className="relative px-4 pb-10 pt-7 sm:px-6 sm:pb-14 sm:pt-12">
          <div className="pointer-events-none absolute -left-24 top-8 h-64 w-64 rounded-full bg-emerald-200/50 blur-3xl" />
          <div className="pointer-events-none absolute -right-24 bottom-0 h-72 w-72 rounded-full bg-lime-100/80 blur-3xl" />
          <div className="relative mx-auto max-w-4xl text-center">
            <p className="mb-5 text-sm font-bold tracking-[0.18em] text-emerald-800 sm:text-base">
              LEARN <span className="px-1 text-amber-500">•</span> PREPARE <span className="px-1 text-amber-500">•</span> SUCCEED
            </p>
            <div className="rounded-[2rem] border border-white/90 bg-white/75 px-5 py-8 shadow-[0_20px_60px_rgba(6,78,59,0.10)] ring-1 ring-emerald-100/80 backdrop-blur-sm sm:px-10 sm:py-11">
              <AcademicMark />
              <p className="mb-3 text-xs font-extrabold uppercase tracking-[0.22em] text-emerald-700 sm:text-sm">
                ExamBridge Academy
              </p>
              <h1 className="font-heading text-3xl font-extrabold leading-[1.12] tracking-tight text-emerald-950 sm:text-5xl md:text-6xl">
                Ace JAMB &amp; WAEC
                <span className="mt-1 block text-emerald-700">with focused practice</span>
              </h1>
              <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-emerald-900/80 sm:mt-6 sm:text-xl">
                Video lessons, PDF notes, and real CBT practice — built for Nigerian students preparing for JAMB and WAEC.
              </p>
              <div className="mx-auto mt-7 max-w-sm sm:mt-9">
                <Link
                  href="/register"
                  className="flex min-h-[58px] w-full items-center justify-center rounded-2xl bg-gradient-to-r from-emerald-800 via-emerald-700 to-green-700 px-8 py-4 text-lg font-extrabold text-white shadow-[0_12px_28px_rgba(6,95,70,0.24)] transition hover:-translate-y-0.5 hover:shadow-[0_16px_32px_rgba(6,95,70,0.28)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300 sm:text-xl"
                >
                  Register <span className="ml-2" aria-hidden="true">→</span>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Keep the existing hero photograph unchanged. */}
        <section className="mx-auto w-full max-w-6xl px-0 sm:px-6">
          <div className="relative aspect-[16/9] w-full overflow-hidden bg-emerald-900 shadow-[0_18px_45px_rgba(6,78,59,0.18)] sm:rounded-3xl">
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
        <section className="relative mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="mb-9 text-center sm:mb-12">
            <p className="mb-2 text-xs font-extrabold uppercase tracking-[0.22em] text-emerald-700">Your learning toolkit</p>
            <h2 className="font-heading text-3xl font-extrabold tracking-tight text-emerald-950 sm:text-4xl">What we do</h2>
            <div className="mx-auto mt-4 h-1.5 w-16 rounded-full bg-gradient-to-r from-emerald-600 to-lime-400" />
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => (
              <article
                key={feature.title}
                className={`group rounded-3xl border ${feature.tone} bg-white p-6 shadow-[0_12px_32px_rgba(6,78,59,0.07)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_18px_38px_rgba(6,78,59,0.12)] sm:p-7`}
              >
                <FeatureIcon name={feature.icon} />
                <h3 className="mt-5 font-heading text-xl font-extrabold leading-snug text-emerald-950">{feature.title}</h3>
                <p className="mt-3 text-base leading-relaxed text-emerald-900/75">{feature.body}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Subjects are intentionally not shown on the public landing page. */}

        {/* How it works */}
        <section className="relative border-y border-emerald-100 bg-gradient-to-br from-emerald-100 via-green-50 to-amber-50/80 px-4 py-14 sm:px-6 sm:py-20">
          <div className="pointer-events-none absolute right-8 top-8 hidden h-24 w-24 rounded-full border-[14px] border-white/50 lg:block" />
          <div className="relative mx-auto max-w-6xl">
            <div className="mb-10 text-center sm:mb-12">
              <p className="mb-2 text-xs font-extrabold uppercase tracking-[0.22em] text-emerald-700">Your path to better preparation</p>
              <h2 className="font-heading text-3xl font-extrabold tracking-tight text-emerald-950 sm:text-4xl">How it works</h2>
              <div className="mx-auto mt-4 h-1.5 w-16 rounded-full bg-gradient-to-r from-emerald-600 to-amber-400" />
            </div>
            <div className="grid gap-5 md:grid-cols-3">
              {steps.map((step) => (
                <article key={step.n} className="rounded-3xl border border-white bg-white/85 p-6 text-center shadow-[0_12px_32px_rgba(6,78,59,0.07)] sm:p-8">
                  <div className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl ${step.tone} shadow-inner`}>
                    <StepIcon step={step.n} />
                  </div>
                  <div className="mx-auto mt-4 flex h-8 w-8 items-center justify-center rounded-full bg-emerald-800 text-sm font-extrabold text-white shadow-md">{step.n}</div>
                  <h3 className="mt-4 font-heading text-xl font-extrabold text-emerald-950">{step.title}</h3>
                  <p className="mt-2 text-base leading-relaxed text-emerald-900/75">{step.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Closing brand statement */}
        <section className="relative overflow-hidden bg-gradient-to-r from-emerald-800 via-emerald-700 to-green-700 px-4 py-12 text-center sm:py-16">
          <div className="pointer-events-none absolute -left-10 -top-20 h-52 w-52 rounded-full border-[24px] border-white/5" />
          <div className="pointer-events-none absolute -bottom-24 -right-10 h-64 w-64 rounded-full border-[30px] border-lime-200/10" />
          <p className="relative font-heading text-2xl font-extrabold tracking-tight text-white sm:text-3xl md:text-4xl">
            Better students. Brighter futures.
          </p>
          <p className="relative mt-3 text-sm font-medium tracking-wide text-emerald-50/85 sm:text-base">Learn with purpose. Prepare with confidence.</p>
        </section>

        {/* Simple brand-only footer */}
        <footer className="border-t border-emerald-100 bg-white px-4 py-8 sm:py-10">
          <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 text-center">
            <Logo size={52} />
            <div>
              <p className="font-heading text-xl font-extrabold tracking-tight text-emerald-900">Exam Bridge</p>
              <p className="mt-1 text-sm font-semibold tracking-wide text-emerald-700">Learn • Prepare • Succeed</p>
            </div>
            <p className="pt-2 text-xs font-medium text-emerald-800/65">© {new Date().getFullYear()} Exam Bridge</p>
          </div>
        </footer>
      </div>
    </>
  );
}
