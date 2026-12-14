import StudentHeader from "@/components/student/StudentHeader";
import Card from "@/components/ui/Card";
import Section from "@/components/ui/Section";
import ExamCard from "@/components/student/ExamCard";
import { listExamsForStudent } from "@/lib/data/student/cbt";
import { getCurrentProfile } from "@/lib/data/student/profile";
import { listPublishedSubjects, getTopicsBySubject } from "@/lib/data/student/subjects";

export const dynamic = "force-dynamic";

export default async function CbtListPage() {
  const [exams, profile, subjects] = await Promise.all([
    listExamsForStudent(), getCurrentProfile(), listPublishedSubjects(),
  ]);
  const general = exams.filter((exam) => exam.is_general || (!exam.subject_id && !exam.topic_id));
  const subjectExams = exams.filter((exam) => !exam.is_general && Boolean(exam.subject_id));
  const topicIds = [...new Set(subjectExams.map((exam) => exam.topic_id).filter((id): id is string => Boolean(id)))];
  const topicRows = await Promise.all(subjects.map(async (subject) => ({ subject, topics: await getTopicsBySubject(subject.id) })));
  const topicName = new Map(topicRows.flatMap(({ topics }) => topics.map((topic) => [topic.id, topic.title] as const)));
  const grouped = subjects.map((subject) => ({
    subject,
    generalExams: subjectExams.filter((exam) => exam.subject_id === subject.id && !exam.topic_id),
    topics: topicIds.filter((id) => subjectExams.some((exam) => exam.subject_id === subject.id && exam.topic_id === id)).map((id) => ({ id, title: topicName.get(id) || "Topic CBT", exams: subjectExams.filter((exam) => exam.subject_id === subject.id && exam.topic_id === id) })),
  })).filter((group) => group.generalExams.length || group.topics.length);

  return (
    <div>
      <StudentHeader title="CBT Practice" userName={profile?.full_name || "Student"} />
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-5 sm:px-6">
        <Section title="General CBT" tint="gold">
          {general.length ? <div className="space-y-3">{general.map((exam, idx) => <ExamCard key={exam.id} index={idx} exam={{ id: exam.id, title: exam.title, question_count: exam.question_count, duration_mins: exam.duration_mins, pass_mark: exam.pass_mark }} />)}</div> : <Card className="py-6 text-center"><p className="text-sm text-text-muted">No general CBT examinations available yet.</p></Card>}
        </Section>
        <div className="space-y-5">
          <div><h2 className="font-heading text-2xl font-extrabold text-[#073b31]">Subject CBT</h2><p className="mt-1 text-sm text-text-secondary">Choose a subject, then practise by topic.</p></div>
          {grouped.length ? grouped.map(({ subject, generalExams, topics }) => (
            <section key={subject.id} className="overflow-hidden rounded-[1.6rem] border border-emerald-100 bg-gradient-to-br from-[#effcf3] to-[#eaf4ff] p-4 sm:p-5 shadow-sm">
              <h3 className="mb-4 flex items-center gap-3 font-heading text-xl font-extrabold text-[#073b31]"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f5c928] text-lg font-black text-[#153d31]">{subject.name.charAt(0)}</span>{subject.name}</h3>
              {generalExams.length > 0 && <div className="mb-4 space-y-2"><p className="text-xs font-extrabold uppercase tracking-wider text-emerald-800">Subject-wide practice</p>{generalExams.map((exam, idx) => <ExamCard key={exam.id} index={idx} exam={{ id: exam.id, title: exam.title, question_count: exam.question_count, duration_mins: exam.duration_mins, pass_mark: exam.pass_mark }} />)}</div>}
              {topics.map((topic) => <div key={topic.id} className="mb-4 last:mb-0"><p className="mb-2 text-sm font-bold text-[#285b4d]">{topic.title}</p><div className="space-y-2">{topic.exams.map((exam, idx) => <ExamCard key={exam.id} index={idx} exam={{ id: exam.id, title: exam.title, question_count: exam.question_count, duration_mins: exam.duration_mins, pass_mark: exam.pass_mark }} />)}</div></div>)}
            </section>
          )) : <Card className="py-8 text-center"><p className="text-sm text-text-muted">No subject or topic CBT examinations available yet.</p></Card>}
        </div>
      </div>
    </div>
  );
}
