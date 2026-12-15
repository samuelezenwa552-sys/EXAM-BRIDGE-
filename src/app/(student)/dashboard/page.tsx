import Link from "next/link";
import Image from "next/image";
import Card from "@/components/ui/Card";
import StudentHeader from "@/components/student/StudentHeader";
import Button from "@/components/ui/Button";
import Section from "@/components/ui/Section";
import SubscriptionPrompt from "@/components/student/SubscriptionPrompt";
import {
  getCurrentProfile,
  isSubscriptionActive,
} from "@/lib/data/student/profile";
import { getVideosGlobal } from "@/lib/data/contentAvailability";
import { createClient } from "@/lib/supabase/server";
import { getSupportUrl } from "@/lib/data/platformSettings";
import SupportFab from "@/components/shared/SupportFab";

export const dynamic = "force-dynamic";



export default async function DashboardPage() {
  const profile = await getCurrentProfile();
  const subscribed = isSubscriptionActive(profile);
  const videosGlobal = await getVideosGlobal();
  const supportUrl = await getSupportUrl();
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

  try {
    const supabase = await createClient();

    if (profile) {
      const { data: prog } = await supabase
        .from("progress")
        .select("topic_id, last_viewed_at")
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


    }

    const { data: recent } = await supabase
      .from("subjects")
      .select("id, name, slug, color, created_at")
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(2);
    if (recent) {
      for (const s of recent) {
        const { count } = await supabase
          .from("topics")
          .select("id", { count: "exact", head: true })
          .eq("subject_id", s.id);
        recentSubjects.push({
          id: s.id,
          name: s.name,
          slug: s.slug,
          color: s.color,
          topicCount: count || 0,
        });
      }
    }
  } catch {
    /* empty ok */
  }

  return (
    <div>
      <StudentHeader title="Home" userName={profile?.full_name || "Student"} />
      <SubscriptionPrompt show={!subscribed} />
      <div className="px-4 sm:px-6 py-5 max-w-5xl mx-auto space-y-5">
        {videosGlobal === "hold" && (
          <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-white/80 px-3 py-2 shadow-sm">
            <span className="relative flex h-3 w-3 shrink-0">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-60" />
              <span className="relative inline-flex h-3 w-3 rounded-full bg-red-600" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-extrabold uppercase tracking-wide text-emerald-800">Video lessons · Coming soon</p>
              <p className="text-xs text-text-secondary">Quality video lessons are being prepared. Notes and CBT practice are available now.</p>
            </div>
          </div>
        )}
        {/* Hero */}
        <div className="relative w-full h-[200px] md:h-[280px] rounded-2xl overflow-hidden">
          <Image
            src="/images/dashboard-hero.png"
            alt=""
            fill
            className="object-cover"
            priority
            sizes="(max-width: 1024px) 100vw, 1200px"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-primary-dark/95 via-primary/75 to-accent-dark/50" />
          <div className="absolute inset-0 p-5 sm:p-8 flex flex-col justify-end">
            <h1 className="font-heading text-xl sm:text-2xl md:text-3xl font-bold text-white">
              Welcome back, {firstName}
            </h1>
            <p className="text-sm text-white/85 mt-1">
              Your JAMB journey continues.
            </p>
            {!subscribed && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-white/20 text-white">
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

        {/* Continue */}
        <Card className="flex flex-col sm:flex-row sm:items-center gap-3 border-2 border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-amber-50 p-5 shadow-md">
          {continueTopic ? (
            <>
              <div className="flex-1 min-w-0">
                <p className="text-xs text-text-muted">Continue where you left off</p>
                <p className="font-semibold text-text-primary truncate">
                  {continueTopic.title}
                </p>
                <p className="text-xs text-text-secondary">{continueTopic.subjectName}</p>
              </div>
              <Link href={continueTopic.href}>
                <Button size="sm">Continue</Button>
              </Link>
            </>
          ) : (
            <>
              <div className="flex-1">
                <p className="font-heading text-lg font-extrabold text-primary-dark">Start with a subject</p>
                <p className="text-sm text-text-secondary">Pick a subject and begin learning</p>
              </div>
              <Link href="/subjects">
                <Button size="sm">Browse</Button>
              </Link>
            </>
          )}
        </Card>

        {/* Newly added subjects */}
        {recentSubjects.length > 0 && (
          <div className="rounded-2xl bg-green-50 border border-primary/25 border-l-4 border-l-accent p-4 shadow-sm">
            <h2 className="font-heading font-semibold text-text-primary mb-3 flex items-center gap-2">
              Newly Added
              <span className="text-[10px] font-bold uppercase tracking-wide bg-secondary text-primary-dark px-2 py-0.5 rounded-full">
                NEW
              </span>
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {recentSubjects.map((s, i) => (
                <Link
                  key={s.id}
                  href={`/subjects/${s.slug}`}
                  className="relative flex items-center gap-3 rounded-xl border border-border bg-surface p-3 hover:border-primary/30"
                >
                  <span className="w-8 h-8 rounded-full bg-secondary text-primary-dark text-sm font-bold flex items-center justify-center shrink-0">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold line-clamp-1">{s.name}</p>
                    <p className="text-[10px] text-text-muted">{s.topicCount} topics</p>
                  </div>
                  <span className="text-[9px] font-bold uppercase bg-accent-light text-accent-dark px-1.5 py-0.5 rounded absolute top-2 right-8">
                    NEW
                  </span>
                  <span className="text-text-muted">›</span>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Quick tiles */}
        <Section title="Quick action" tint="gold">
          <Link href="/cbt" className="flex min-h-[104px] items-center gap-4 rounded-2xl border border-amber-200 bg-white p-5 shadow-sm hover:border-primary/40">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-100 text-2xl">📝</span>
            <span><span className="block font-semibold text-text-primary">CBT Practice</span><span className="mt-1 block text-sm text-text-muted">Take timed practice exams</span></span>
            <span className="ml-auto text-xl text-primary">›</span>
          </Link>
        </Section>

      </div>
      <SupportFab url={supportUrl} />
    </div>
  );
}
