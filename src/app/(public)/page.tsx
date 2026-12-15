import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import Logo from "@/components/brand/Logo";
import Button from "@/components/ui/Button";
import ExamBridgeHowItWorks from "@/components/landing/ExamBridgeHowItWorks";
import { pageMeta } from "@/lib/seo";
import { getPublicSettings } from "@/lib/data/student/settings";
import { getPublicPricingSettings } from "@/lib/data/platformSettings";

export const metadata: Metadata = pageMeta({
  title: "Exam Bridge — Ace JAMB & WAEC with Focused Practice",
  description: "Video lessons, PDF study notes, and CBT practice for JAMB and WAEC. Built for Nigerian students.",
  path: "/",
});

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  const [settings, pricing] = await Promise.all([
    getPublicSettings(),
    getPublicPricingSettings(),
  ]);
  const firstPrice = Number(pricing.subscription_price) || 0;
  const renewalPrice = Number(pricing.renewal_subscription_price) || 0;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "EducationalOrganization",
    name: "Exam Bridge",
    description:
      "Exam preparation platform for JAMB and WAEC students.",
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
      <div className="min-h-screen bg-gradient-to-b from-primary-soft via-background to-primary-light/60">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-border/80 bg-surface/95 backdrop-blur">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2">
            <Logo size={40} />
            <span className="font-heading font-bold text-primary hidden sm:inline">
              Exam Bridge
            </span>
          </Link>
          <Link href="/login" className="inline-flex min-h-11 items-center justify-center rounded-xl border-2 border-primary bg-primary px-6 font-extrabold text-white shadow-md transition hover:-translate-y-0.5 hover:bg-primary-dark focus:outline-none focus:ring-4 focus:ring-primary/20">
            Login
          </Link>
        </div>
      </header>

      {/* Hero text */}
      <section className="max-w-5xl mx-auto px-4 pt-10 pb-7 text-center">
        <div className="mb-5 flex flex-col items-center gap-2">
          <p className="text-lg sm:text-xl md:text-2xl font-extrabold text-primary-dark tracking-wide">
            Learn • Prepare • Succeed
          </p>
          <svg aria-hidden="true" viewBox="0 0 64 28" className="h-6 w-14 text-primary">
            <path d="M4 8 32 1l28 7-28 8L4 8Z" fill="currentColor"/>
            <path d="M15 12v8c10 6 24 6 34 0v-8L32 17 15 12Z" fill="currentColor" opacity=".78"/>
            <path d="M58 9v11" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
            <circle cx="58" cy="23" r="2" fill="#EAB308"/>
          </svg>
        </div>
        <div className="relative mx-auto max-w-4xl overflow-hidden rounded-[2rem] border border-white/80 bg-gradient-to-br from-sky-100 via-emerald-50 to-amber-100 p-6 sm:p-9 shadow-[0_24px_70px_rgba(16,91,66,0.13)]">
          <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-16 h-48 w-48 rounded-full bg-sky-300/35 blur-2xl" />
          <div aria-hidden="true" className="pointer-events-none absolute -left-12 bottom-0 h-40 w-40 rounded-full bg-yellow-300/40 blur-2xl" />
          <h1 className="relative font-heading text-3xl sm:text-4xl md:text-5xl font-extrabold text-[#062f29] leading-[1.12] tracking-tight">
            Ace JAMB Academy with focused practice
          </h1>
        <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link href="/register" className="w-full sm:w-auto">
            <Button fullWidth className="sm:w-auto min-h-[48px] px-8">
              Register
            </Button>
          </Link>
        </div>
      </div>
      </section>

      {/* Full-width hero image */}
      <section className="w-full px-0 sm:px-4 max-w-6xl mx-auto -mt-1">
        <div className="relative w-full aspect-[16/9] sm:rounded-[2rem] overflow-hidden bg-primary-dark shadow-[0_24px_60px_rgba(6,47,41,0.22)] ring-4 ring-white/70">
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
      <section className="max-w-6xl mx-auto px-4 py-14 sm:py-16">
        <div className="relative overflow-hidden rounded-[2rem] border border-white/80 bg-gradient-to-br from-[#e6fbf2] via-[#f4fff9] to-[#e3f2ff] p-6 sm:p-10 shadow-[0_20px_55px_rgba(14,116,84,0.10)]">
          <div aria-hidden="true" className="absolute -right-10 -top-10 h-40 w-40 rounded-full border-[18px] border-sky-200/50" />
          <div aria-hidden="true" className="absolute -left-10 -bottom-16 h-48 w-48 rounded-full border-[22px] border-yellow-200/50" />
          <div className="relative text-center max-w-3xl mx-auto mb-8 sm:mb-10">
            <p className="inline-flex items-center rounded-full border border-emerald-200 bg-white/80 px-4 py-2 text-xs sm:text-sm font-extrabold uppercase tracking-[0.22em] text-emerald-800 shadow-sm">
              Your learning toolkit
            </p>
            <h2 className="mt-4 font-heading text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-black">
              What We Do
            </h2>
            <p className="mt-4 text-lg sm:text-xl md:text-2xl font-bold leading-relaxed text-black">
              The tools and resources to help you prepare with confidence.
            </p>
          </div>
          <div className="relative grid sm:grid-cols-3 gap-4">
            {[
              {
                letter: "V",
                title: "Video lessons",
                tag: settings.videos_global === "release" ? "Now available" : "Coming soon",
                body: settings.videos_global === "release"
                  ? "Watch engaging lessons and strengthen your understanding at your own pace."
                  : "Quality video lessons are being prepared. They will appear here when released.",
                style: "from-rose-500 via-red-500 to-pink-600",
                icon: "▶",
              },
              { letter: "P", title: "PDF study notes", tag: "Study anywhere", body: "Read structured study notes and revise at your own pace.", style: "from-amber-300 via-yellow-300 to-orange-300", icon: "▤" },
              { letter: "C", title: "CBT practice", tag: "Test yourself", body: "Build confidence with timed practice and instant results.", style: "from-sky-500 via-blue-500 to-indigo-600", icon: "✓" },
            ].map((c) => (
              <div key={c.title} className={`relative min-h-[230px] overflow-hidden rounded-[1.7rem] bg-gradient-to-br ${c.style} p-6 text-white shadow-[0_16px_35px_rgba(15,23,42,0.15)] ring-1 ring-white/60`}>
                <div className="absolute -right-3 -top-8 text-[9rem] font-black leading-none opacity-[0.13]">{c.letter}</div>
                <div className="relative flex items-start justify-between gap-3">
                  <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white text-3xl font-black text-slate-800 shadow-lg">{c.icon}</span>
                  <span className="rounded-full bg-white/90 px-3 py-2 text-[10px] font-extrabold uppercase tracking-[0.16em] text-slate-800">{c.tag}</span>
                </div>
                <h3 className="relative mt-8 font-heading text-xl sm:text-2xl font-extrabold">{c.title}</h3>
                <p className="relative mt-2 text-sm sm:text-base font-medium leading-relaxed text-white/95">{c.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <ExamBridgeHowItWorks />

      <section className="mx-auto max-w-5xl px-4 py-12 sm:py-16">
        <div className="rounded-[2rem] border border-emerald-100 bg-white/90 p-6 shadow-[0_18px_45px_rgba(16,91,66,0.10)] sm:p-9">
          <div className="text-center">
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-emerald-700">Simple subscription pricing</p>
            <h2 className="mt-2 font-heading text-3xl font-extrabold text-emerald-950">Choose your access</h2>
            <p className="mt-2 text-sm text-slate-600">The current prices are set by the ExamBridge administrator.</p>
          </div>
          <div className="mt-7 grid gap-4 sm:grid-cols-2">
            <div className="rounded-3xl border border-emerald-200 bg-gradient-to-br from-[#d9fae9] via-[#effdf5] to-white p-6 text-center shadow-[0_12px_28px_rgba(16,120,78,0.10)]">
              <p className="text-sm font-extrabold uppercase tracking-wide text-emerald-900">First subscription</p>
              <p className="mt-3 text-3xl font-black text-emerald-950 sm:text-4xl">₦{firstPrice.toLocaleString("en-NG")} <span className="text-sm font-bold text-emerald-800">/ month</span></p>
              <p className="mt-2 text-sm font-medium text-emerald-800">Your initial payment</p>
            </div>
            <div className="rounded-3xl border border-amber-200 bg-gradient-to-br from-[#fff0bf] via-[#fff9e6] to-white p-6 text-center shadow-[0_12px_28px_rgba(180,120,20,0.10)]">
              <p className="text-sm font-extrabold uppercase tracking-wide text-amber-900">Subsequent renewal</p>
              <p className="mt-3 text-3xl font-black text-amber-950 sm:text-4xl">₦{renewalPrice.toLocaleString("en-NG")} <span className="text-sm font-bold text-amber-900">/ month</span></p>
              <p className="mt-2 text-sm font-medium text-amber-900">Each renewal after your first subscription</p>
            </div>
          </div>
          <div className="mt-7 text-center"><Link href="/register" className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-gradient-to-r from-emerald-800 to-emerald-600 px-8 py-3 font-extrabold text-white shadow-lg shadow-emerald-900/20 transition hover:-translate-y-0.5 hover:shadow-xl">Register to Subscribe</Link><p className="mt-2 text-xs font-medium text-slate-500">Create your student account to get started.</p></div>
        </div>
      </section>

      <section className="max-w-3xl mx-auto px-4 py-12 text-center">
        <p className="font-heading text-xl sm:text-2xl font-bold text-primary">
          Better students. Brighter futures.
        </p>
      </section>

      <footer className="border-t border-border bg-surface">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-2 px-4 py-8 text-center">
          <Logo size={44} />
          <p className="font-heading text-lg font-extrabold text-primary">Exam Bridge</p>
          <p className="text-xs text-text-muted">© 2026 Exam Bridge</p>
        </div>
      </footer>
    </div>
    </>
  );
}
