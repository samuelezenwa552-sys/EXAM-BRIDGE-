import Link from "next/link";
import { notFound } from "next/navigation";
import StudentHeader from "@/components/student/StudentHeader";
import Card from "@/components/ui/Card";
import Section from "@/components/ui/Section";
import { cn } from "@/lib/utils";
import {
  getSubjectBySlug,
  getTopicsBySubject,
} from "@/lib/data/student/subjects";
import { getCurrentProfile } from "@/lib/data/student/profile";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ slug: string }>;
}

export default async function SubjectDetailPage({ params }: Props) {
  const { slug } = await params;
  const subject = await getSubjectBySlug(slug);
  if (!subject) notFound();
  const topics = await getTopicsBySubject(subject.id);
  const profile = await getCurrentProfile();

  return (
    <div>
      <StudentHeader
        title={subject.name}
        showBack
        backHref="/subjects"
        userName={profile?.full_name || "Student"}
      />
      <div className="px-4 sm:px-6 py-5 max-w-3xl mx-auto space-y-4">
        {subject.description && (
          <section className="relative isolate overflow-hidden rounded-[28px] border border-amber-200/80 bg-gradient-to-br from-[#fff8d9] via-[#f1fff5] to-[#e5f4ff] p-5 shadow-[0_16px_38px_rgba(18,92,66,0.12)] sm:rounded-[32px] sm:p-7">
            <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-14 -z-10 h-44 w-44 rounded-full bg-amber-200/45 blur-2xl" />
            <div aria-hidden="true" className="pointer-events-none absolute -bottom-16 -left-10 -z-10 h-40 w-40 rounded-full bg-emerald-200/45 blur-2xl" />
            <div className="relative flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-800 text-xl text-white shadow-md" aria-hidden="true">✦</span>
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-emerald-800">Explore this subject</p>
                <h2 className="mt-0.5 font-heading text-xl font-extrabold tracking-tight text-emerald-950 sm:text-2xl">Subject Introduction</h2>
              </div>
            </div>
            <div className="relative mt-4 rounded-2xl border border-white/80 bg-white/65 p-4 shadow-sm sm:mt-5 sm:p-5">
              <p className="whitespace-pre-line text-[15px] font-medium leading-[1.85] text-emerald-950 sm:text-base sm:leading-[1.9]">
                {subject.description}
              </p>
            </div>
            <div className="relative mt-4 flex items-center gap-2 text-xs font-bold text-emerald-800 sm:text-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
              <span>Read the introduction, then explore the topics below.</span>
            </div>
          </section>
        )}

        {subject.general_cbt_id && (
          <Link
            href={`/subjects/${slug}/general-cbt`}
            className="card-gloss block p-4 rounded-[20px] bg-gradient-to-r from-primary to-primary-dark text-white font-heading font-bold text-center text-sm shadow-card hover:-translate-y-0.5 transition-all"
          >
            Take general CBT →
          </Link>
        )}

        <Section title="Topics" tint="green">
          {topics.length === 0 ? (
            <Card className="text-center py-8" tint="green">
              <p className="text-sm text-text-muted">No topics published yet.</p>
            </Card>
          ) : (
            <div className="space-y-2.5">
              {topics.map((t, idx) => {
                const i = idx % 3;
                const gradients = [
                  "from-primary-light to-cream",
                  "from-accent-light to-cream",
                  "from-calm-light to-cream",
                ];
                return (
                  <Link
                    key={t.id}
                    href={`/subjects/${slug}/topics/${t.id}`}
                    className={cn(
                      "card-gloss block p-4 rounded-[18px] border border-white/50 bg-gradient-to-br",
                      "shadow-[0_6px_18px_-6px_rgba(22,101,52,0.1)] hover:-translate-y-0.5 transition-all",
                      gradients[i]
                    )}
                  >
                    <p className="relative z-10 font-heading font-bold text-sm text-text-primary">
                      {t.title}
                    </p>
                    {t.duration && (
                      <p className="relative z-10 text-xs text-text-muted mt-1">
                        {t.duration}
                      </p>
                    )}
                  </Link>
                );
              })}
            </div>
          )}
        </Section>
      </div>
    </div>
  );
}
