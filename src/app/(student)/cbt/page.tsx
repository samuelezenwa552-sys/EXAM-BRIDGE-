import StudentHeader from "@/components/student/StudentHeader";
import StudentCbtBrowser from "@/components/student/StudentCbtBrowser";
import { listExamsForStudent } from "@/lib/data/student/cbt";
import { getCurrentProfile } from "@/lib/data/student/profile";
import { listPublishedSubjects, getTopicsBySubject } from "@/lib/data/student/subjects";
import { getMySubjectIds } from "@/lib/data/student/mySubjects";

export const dynamic = "force-dynamic";

export default async function CbtListPage() {
  const [exams, profile, subjects] = await Promise.all([
    listExamsForStudent(), getCurrentProfile(), listPublishedSubjects(),
  ]);
  const [mySubjectIds, topicRows] = await Promise.all([
    getMySubjectIds(profile?.id),
    Promise.all(subjects.map(async subject => [subject.id, await getTopicsBySubject(subject.id)] as const)),
  ]);
  const topicsBySubject = Object.fromEntries(topicRows);
  return (
    <div>
      <StudentHeader title="CBT Practice" userName={profile?.full_name || "Student"} />
      <div className="mx-auto max-w-4xl space-y-5 px-4 py-5 sm:px-6">
        <StudentCbtBrowser subjects={subjects} mySubjectIds={mySubjectIds} topicsBySubject={topicsBySubject} exams={exams} />
      </div>
    </div>
  );
}
