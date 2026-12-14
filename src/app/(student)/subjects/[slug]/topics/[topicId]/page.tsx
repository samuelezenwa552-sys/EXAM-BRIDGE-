import Link from "next/link";
import { notFound } from "next/navigation";
import StudentHeader from "@/components/student/StudentHeader";
import ContentLock from "@/components/student/ContentLock";
import MaterialsViewer from "@/components/student/MaterialsViewer";
import TopicCoverViewer from "@/components/student/TopicCoverViewer";
import Section from "@/components/ui/Section";
import { getSubjectBySlug } from "@/lib/data/student/subjects";
import { getTopicById } from "@/lib/data/subjects";
import { listMaterialsByTopic } from "@/lib/data/student/materials";
import { getCurrentProfile } from "@/lib/data/student/profile";
import { getTopicSummaryImageUrl } from "@/lib/actions/student/materials";
import { getVideosGlobal } from "@/lib/data/contentAvailability";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ slug: string; topicId: string }>;
}

export default async function TopicDetailPage({ params }: Props) {
  const { slug, topicId } = await params;
  const subject = await getSubjectBySlug(slug);
  if (!subject) notFound();
  const topic = await getTopicById(topicId);
  if (!topic) notFound();
  const materials = await listMaterialsByTopic(topicId);
  const profile = await getCurrentProfile();
  const videosGlobal = await getVideosGlobal();
  const summary = await getTopicSummaryImageUrl(topicId);
  const summaryUrl = "url" in summary ? summary.url : null;

  let topicExamId: string | null = null;
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("cbt_exams")
      .select("id")
      .eq("topic_id", topicId)
      .eq("is_active", true)
      .limit(1)
      .maybeSingle();
    topicExamId = data?.id || null;
  } catch {
    topicExamId = null;
  }

  return (
    <div>
      <StudentHeader
        title={topic.title}
        showBack
        backHref={`/subjects/${slug}`}
        userName={profile?.full_name || "Student"}
      />
      <div className="px-4 sm:px-6 py-5 max-w-3xl mx-auto space-y-4">
        <div className="space-y-4">
          <TopicCoverViewer imageUrl={summaryUrl} title={topic.title} />
          {topic.description && (
            <div className="rounded-[1.6rem] border border-emerald-100 bg-gradient-to-br from-[#e8fff2] via-[#f2fff9] to-[#e5f2ff] p-5 sm:p-7 shadow-[0_12px_32px_rgba(16,95,72,0.09)]">
              <p className="text-base sm:text-lg font-semibold leading-[1.8] text-[#164b3d]">
                {topic.description}
              </p>
            </div>
          )}
        </div>

        <Section title="Materials" tint="green">
          <ContentLock label="Subscribe to view videos, PDFs, and images.">
            {materials.length === 0 ? (
              <p className="text-sm text-text-muted py-4 text-center">
                No materials for this topic yet.
              </p>
            ) : (
              <MaterialsViewer
                topicId={topicId}
                materials={materials}
                subjectTitle={subject.name}
                topicTitle={topic.title}
                videosGlobal={videosGlobal}
              />
            )}
          </ContentLock>
        </Section>

        {topicExamId && (
          <Section title="Practice" tint="blue">
            <ContentLock label="Subscribe to start this topic CBT.">
              <Link
                href={`/cbt/${topicExamId}`}
                className="card-gloss block text-center p-4 rounded-[18px] bg-gradient-to-r from-primary to-primary-dark text-white font-heading font-bold text-sm shadow-card hover:-translate-y-0.5 transition-all"
              >
                Start topic CBT →
              </Link>
            </ContentLock>
          </Section>
        )}
      </div>
    </div>
  );
}
