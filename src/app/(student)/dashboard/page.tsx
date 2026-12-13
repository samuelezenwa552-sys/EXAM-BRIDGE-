import Link from "next/link";
import Image from "next/image";
import StudentHeader from "@/components/student/StudentHeader";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import Section from "@/components/ui/Section";
import SubscriptionPrompt from "@/components/student/SubscriptionPrompt";
import {
  getCurrentProfile,
  isSubscriptionActive,
} from "@/lib/data/student/profile";
import { getVideosGlobal } from "@/lib/data/contentAvailability";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const profile = await getCurrentProfile();
  const subscribed = isSubscriptionActive(profile);
  const videosGlobal = await getVideosGlobal();
  const firstName =
    profile?.full_name?.split(" ")[0] ||
    profile?.email?.split("@")[0] ||
    "Student";

  const recentSubjects: {
    id: string;
    name: string;
    slug: string;
    color: string | null;
    topicCount: number;
  }[] = [];
  let continueTopic: {
    title: string;
    subjectName: string;
    href: string;
  } | null = null;
  let unreadCount = 0;

  try {
    const supabase = await createClient();

    if (profile) {
      const { data: prog } = await supabase
        .from("progress")
        .select("percent, topic_id, last_viewed_at")
        .eq("student_id", profile.id)
        .order("last_viewed_at", { ascending: false });

      if (prog && prog.length) {
        const last = prog[0];
        if (last?.topic_id) {
          const { data: topic } = await supabase
            .from("topics")
            .select("id, title, subject_id, subjects(name, slug)")
            .eq("id", last.topic_id)
            .maybeSingle();
          if (topic) {
            const sub = topic.subjects as
              | { name: string; slug: string }
              | { name: string; slug: string }[]
              | null;
            const subObj = Array.isArray(sub) ? sub[0] : sub;
            continueTopic = {
              title: topic.title,
              subjectName: subObj?.name || "Subject",
              href: subObj?.slug
                ? `/subjects/${subObj.slug}/topics/${topic.id}`
                : "/subjects",
            };
          }
        }
      }

      const { count } = await supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("student_id", profile.id)
        .eq("read", false)
        .or("audience.eq.student,audience.is.null");
      unreadCount = count || 0;
    }

    const { data: recent } = await supabase
      .from("subjects")
      .select("id, name, slug, color, created_at")
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(2);

    if (recent) {
      for (const subject of recent) {
        const { count } = await supabase
          .from("topics")
          .select("id", { count: "exact", head: true })
          .eq("subject_id", subject.id);
        recentSubjects.push({
          id: subject.id,
          name: subject.name,
          slug: subject.slug,
          color: subject.color,
          topicCount: count || 0,
        });
      }
    }
  } catch {
    /* Keep the dashboard usable if optional summary data is unavailable. */
  }

  return (
    <div>
      <StudentHeader
        title="Home"
        userName={profile?.full_name || "Student"}
        unreadCount={unreadCount}
        showLogo
        unreadDotOnly
      />
      <SubscriptionPrompt show={!subscribed} />
      <div className="mx-auto max-w-5xl space-y-5 px-4 py-5 sm:px-6">
        {videosGlobal === "hold" && (
          <div className="relative overflow-hidden rounded-2xl border border-sky-200 bg-gradient-to-r from-sky-100 via-cyan-50 to-emerald-100 px-4 py-3 shadow-sm">
            <span className="absolute right-4 top-4 h-3 w-3 rounded-full bg-red-500 ring-4 ring-red-100" />
            <p className="pr-8 text-xs font-extrabold uppercase tracking-wide text-sky-800">
              Video coming soon
            </p>
            <p className="mt-1 text-sm leading-relaxed text-slate-700">
              Quality video lessons are being prepared for you.
            </p>
          </div>
        )}

        {/* Keep the existing student hero image and its presentation unchanged. */}
        <div className="relative h-[200px] w-full overflow-hidden rounded-2xl md:h-[280px]">
          <Image
            src="/images/dashboard-hero.png"
            alt=""
            fill
            className="object-cover"
            priority
            sizes="(max-width: 1024px) 100vw, 1200px"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-primary-dark/95 via-primary/75 to-accent-dark/50" />
          <div className="absolute inset-0 flex flex-col justify-end p-5 sm:p-8">
            <h1 className="font-heading text-xl font-bold text-white sm:text-2xl md:text-3xl">
              Welcome back, {firstName}
            </h1>
            <p className="mt-1 text-sm text-white/85">
              Your JAMB journey continues.
            </p>
            {!subscribed && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-white/20 px-2.5 py-1 text-xs font-semibold text-white">
                  Inactive
                </span>
                <Link href="/subscribe">
                  <Button size="sm" className="bg-secondary text-primary-dark hover:bg-accent">
                    Subscribe Now
                  </Button>
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Continue learning / browse subjects */}
        <Card className="flex flex-col gap-4 overflow-hidden border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-lime-50 p-5 shadow-md sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            <p className="font-heading text-lg font-extrabold text-emerald-950">
              {continueTopic ? "Continue learning" : "Start with a subject"}
            </p>
            {continueTopic ? (
              <>
                <p className="mt-1 truncate text-sm font-semibold text-emerald-900">
                  {continueTopic.title}
                </p>
                <p className="mt-0.5 text-xs text-emerald-800/75">
                  {continueTopic.subjectName}
                </p>
              </>
            ) : (
              <p className="mt-1 text-sm text-emerald-800/80">
                Pick a subject and begin learning.
              </p>
            )}
          </div>
          <Link href={continueTopic ? continueTopic.href : "/subjects"} className="shrink-0">
            <Button size="md" className="min-w-28">
              {continueTopic ? "Continue" : "Browse subjects"}
            </Button>
          </Link>
        </Card>

        {/* Show only the two most recently added active subjects. */}
        {recentSubjects.length > 0 && (
          <section className="rounded-3xl border border-amber-200 bg-gradient-to-br from-amber-50 via-white to-emerald-50 p-4 shadow-sm sm:p-5">
            <div className="mb-4 flex items-center gap-2">
              <h2 className="font-heading text-lg font-extrabold text-emerald-950">
                Newly Added
              </h2>
              <span className="rounded-full bg-amber-300 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-amber-950">
                NEW
              </span>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {recentSubjects.map((subject, index) => (
                <Link
                  key={subject.id}
                  href={`/subjects/${subject.slug}`}
                  className="flex min-w-0 items-center gap-3 rounded-2xl border border-amber-200 bg-white p-3 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-300 text-sm font-extrabold text-amber-950">
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-emerald-950">
                      {subject.name}
                    </span>
                    <span className="mt-0.5 block text-xs text-emerald-800/70">
                      {subject.topicCount} topics
                    </span>
                  </span>
                  <span className="rounded-lg bg-amber-100 px-2 py-1 text-[9px] font-extrabold text-amber-800">
                    NEW
                  </span>
                  <span className="text-xl text-emerald-800" aria-hidden="true">›</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Only CBT and Results remain in Quick Actions. */}
        <Section title="Quick actions" tint="gold">
          <div className="grid grid-cols-2 gap-3">
            <Link
              href="/cbt"
              className="min-h-[126px] rounded-2xl border border-sky-200 bg-gradient-to-br from-sky-50 to-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-sky-100 text-2xl" aria-hidden="true">📝</span>
              <span className="block text-sm font-extrabold text-slate-900">CBT Practice</span>
              <span className="mt-1 block text-xs text-slate-600">Timed exams</span>
            </Link>
            <Link
              href="/results"
              className="min-h-[126px] rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-amber-100 text-2xl" aria-hidden="true">🏆</span>
              <span className="block text-sm font-extrabold text-slate-900">Results</span>
              <span className="mt-1 block text-xs text-slate-600">View past scores</span>
            </Link>
          </div>
        </Section>
      </div>
    </div>
  );
}
