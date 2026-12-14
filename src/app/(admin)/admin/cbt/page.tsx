import Link from "next/link";
import AdminHeader from "@/components/admin/AdminHeader";
import Card from "@/components/ui/Card";
import Badge from "@/components/ui/Badge";
import { adminListExams } from "@/lib/data/admin/cbt";
import { listPublishedSubjects } from "@/lib/data/student/subjects";
import CbtListActions from "@/components/admin/CbtListActions";

export const dynamic = "force-dynamic";

export default async function AdminCbtPage() {
  const [exams, subjects] = await Promise.all([adminListExams(), listPublishedSubjects()]);
  const general = exams.filter(e => !e.subject_id && !e.topic_id);
  const grouped = subjects.map(subject => ({
    subject,
    exams: exams.filter(e => e.subject_id === subject.id),
  })).filter(group => group.exams.length);

  function ExamRow({ e }: { e: (typeof exams)[number] }) {
    return <div key={e.id} className="flex min-w-0 flex-col gap-3 rounded-2xl border border-emerald-100 bg-white p-4 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2"><h3 className="font-heading font-semibold text-text-primary">{e.title}</h3><Badge variant={e.is_active ? "success" : "default"} size="sm">{e.is_active ? "Active" : "Off"}</Badge>{e.is_general && <Badge variant="info" size="sm">General</Badge>}</div>
        <p className="mt-1 text-xs text-text-muted">{e.topic_title || (e.is_general ? "General practice" : "Subject-wide practice")} · {e.question_count} Q · {e.duration_mins} min · Pass {e.pass_mark}%</p>
      </div>
      <div className="flex shrink-0 gap-3"><Link href={`/admin/cbt/${e.id}`} className="text-sm font-semibold text-primary hover:underline">Edit</Link><Link href={`/admin/cbt/${e.id}/questions`} className="text-sm font-semibold text-primary hover:underline">Questions</Link></div>
    </div>;
  }

  return <div>
    <AdminHeader title="CBT Exams" subtitle={`${exams.length} exams`} />
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-5 sm:px-6">
      <CbtListActions />
      <section className="rounded-3xl border border-amber-100 bg-gradient-to-br from-amber-50 to-emerald-50 p-4 sm:p-5">
        <h2 className="text-xl font-extrabold text-emerald-950">General CBT</h2>
        <p className="mb-3 mt-1 text-sm text-slate-600">Examinations not tied to an individual subject.</p>
        {general.length ? <div className="space-y-3">{general.map(e => <ExamRow key={e.id} e={e} />)}</div> : <Card className="py-5 text-center text-sm text-text-muted">No general examinations.</Card>}
      </section>
      <section className="space-y-4">
        <div><h2 className="text-xl font-extrabold text-emerald-950">CBT by subject</h2><p className="text-sm text-slate-600">Choose a subject to manage its examinations.</p></div>
        {grouped.length ? grouped.map(({subject,exams: subjectExams}) => <section key={subject.id} className="rounded-3xl border border-emerald-100 bg-gradient-to-br from-emerald-50 to-sky-50 p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-lg font-extrabold text-emerald-950">{subject.name}</h3><p className="text-xs text-slate-600">{subjectExams.length} examination{subjectExams.length===1?"":"s"}</p></div><Link href={`/admin/subjects/${subject.id}/cbt`} className="rounded-xl bg-emerald-800 px-3 py-2 text-xs font-bold text-white">Manage subject CBT</Link></div>
          <div className="space-y-3">{subjectExams.map(e => <ExamRow key={e.id} e={e} />)}</div>
        </section>) : <Card className="py-8 text-center text-sm text-text-muted">No subject CBT examinations have been created yet.</Card>}
        {subjects.filter(s=>!grouped.some(g=>g.subject.id===s.id)).length>0 && <div className="rounded-2xl border border-dashed border-emerald-300 p-4"><h3 className="font-bold text-emerald-950">Subjects without CBT</h3><div className="mt-2 flex flex-wrap gap-2">{subjects.filter(s=>!grouped.some(g=>g.subject.id===s.id)).map(s=><Link key={s.id} href={`/admin/subjects/${s.id}/cbt`} className="rounded-full bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-900">{s.name} · Set up CBT</Link>)}</div></div>}
      </section>
    </div>
  </div>;
}
