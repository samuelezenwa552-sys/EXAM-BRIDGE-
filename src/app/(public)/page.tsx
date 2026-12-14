import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import Logo from "@/components/brand/Logo";
import Button from "@/components/ui/Button";
import { listPublishedSubjects } from "@/lib/data/student/subjects";
import SubjectCard from "@/components/student/SubjectCard";
import Section from "@/components/ui/Section";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "Exam Bridge — Ace JAMB & WAEC with Focused Practice",
  description: "Video lessons, PDF study notes, and CBT practice for JAMB and WAEC. Built for Nigerian students.",
  path: "/",
});

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  const subjects = (await listPublishedSubjects()).slice(0, 8);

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
          <div className="flex items-center gap-2">
            <Link href="/login">
              <Button size="sm" variant="ghost">
                Login
              </Button>
            </Link>
            <Link href="/register">
              <Button size="sm">Register</Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero text */}
      <section className="max-w-5xl mx-auto px-4 pt-10 pb-7 text-center">
        <p className="text-sm font-medium text-text-secondary tracking-wide mb-3">
          Learn • Prepare • Succeed
        </p>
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
          <Link href="/subjects" className="w-full sm:w-auto">
            <Button variant="outline" fullWidth className="sm:w-auto min-h-[48px] px-8">
              Explore Subjects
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
              { letter: "V", title: "Video lessons", tag: "Coming soon", body: "Quality video lessons are coming soon.", style: "from-rose-500 via-red-500 to-pink-600", icon: "▶" },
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

      {/* Subjects */}
      {subjects.length > 0 && (
        <section className="max-w-6xl mx-auto px-4 pb-12">
          <Section title="Subjects" tint="green" className="max-w-6xl">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {subjects.map((s, idx) => (
                <SubjectCard
                  key={s.id}
                  index={idx}
                  subject={{
                    id: s.id,
                    name: s.name,
                    slug: s.slug,
                    letter: s.letter || s.name.charAt(0),
                    color: s.color || "#166534",
                    bgColor: s.bg_color || "#DCFCE7",
                  }}
                />
              ))}
            </div>
          </Section>
        </section>
      )}

      {/* How it works */}
      <section className="bg-primary-light/40 border-y border-border">
        <div className="max-w-6xl mx-auto px-4 py-12">
          <h2 className="font-heading text-2xl font-bold text-text-primary text-center mb-8">
            How it works
          </h2>
          <div className="grid sm:grid-cols-3 gap-6">
            {[
              { n: "1", t: "Register", d: "Create a free student account in minutes." },
              { n: "2", t: "Subscribe", d: "Activate access with a simple bank transfer." },
              { n: "3", t: "Learn & Practice", d: "Read notes, practise CBT, and watch videos as we release them." },
            ].map((s) => (
              <div key={s.n} className="text-center">
                <div className="w-12 h-12 rounded-full bg-primary text-white font-heading font-bold text-lg flex items-center justify-center mx-auto mb-3">
                  {s.n}
                </div>
                <h3 className="font-heading font-semibold text-text-primary">{s.t}</h3>
                <p className="text-sm text-text-secondary mt-1">{s.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="max-w-3xl mx-auto px-4 py-12 text-center">
        <p className="font-heading text-xl sm:text-2xl font-bold text-primary">
          Better students. Brighter futures.
        </p>
      </section>

      <footer className="border-t border-border bg-surface">
        <div className="max-w-6xl mx-auto px-4 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Logo size={36} />
            <div>
              <p className="font-heading font-bold text-primary text-sm">Exam Bridge</p>
              <p className="text-xs text-text-muted">Learn • Prepare • Succeed</p>
            </div>
          </div>
          <div className="flex gap-4 text-sm text-text-secondary">
            <Link href="/login" className="hover:text-primary">
              Login
            </Link>
            <Link href="/register" className="hover:text-primary">
              Register
            </Link>
            <Link href="/subscribe" className="hover:text-primary">
              Subscribe
            </Link>
          </div>
          <p className="text-xs text-text-muted">
            © {new Date().getFullYear()} Exam Bridge
          </p>
        </div>
      </footer>
    </div>
    </>
  );
}
