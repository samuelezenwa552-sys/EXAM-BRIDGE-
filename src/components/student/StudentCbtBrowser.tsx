"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import Card from "@/components/ui/Card";
import ExamCard from "@/components/student/ExamCard";
import type { StudentExam } from "@/lib/data/student/cbt";
import type { StudentSubject, StudentTopic } from "@/lib/data/student/subjects";

export default function StudentCbtBrowser({
  subjects, mySubjectIds, topicsBySubject, exams,
}: {
  subjects: StudentSubject[];
  mySubjectIds: string[];
  topicsBySubject: Record<string, StudentTopic[]>;
  exams: StudentExam[];
}) {
  const [tab, setTab] = useState<"mine" | "all">("mine");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const myIds = useMemo(() => new Set(mySubjectIds), [mySubjectIds]);
  const visibleSubjects = tab === "mine" ? subjects.filter(s => myIds.has(s.id)) : subjects;
  const selected = subjects.find(s => s.id === selectedId) || null;
  const general = exams.filter(e => !e.subject_id && !e.topic_id);
  const subjectExams = selected ? exams.filter(e => e.subject_id === selected.id) : [];
  const topics = selected ? (topicsBySubject[selected.id] || []) : [];
  const subjectWide = subjectExams.filter(e => !e.topic_id);
  const topicGroups = topics.map(topic => ({
    topic,
    exams: subjectExams.filter(e => e.topic_id === topic.id),
  })).filter(group => group.exams.length);
  const unlisted = subjectExams.filter(e => e.topic_id && !topics.some(t => t.id === e.topic_id));
  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-emerald-100 bg-gradient-to-br from-[#effcf3] to-[#fff9df] p-4 shadow-sm sm:p-6">
        <div className="mb-4">
          <p className="text-xs font-extrabold uppercase tracking-[.16em] text-emerald-800">Practice by subject</p>
          <h2 className="mt-1 text-2xl font-extrabold text-[#073b31]">Choose your subjects</h2>
          <p className="mt-1 text-sm text-slate-600">Open a subject to see its topics and available CBT examinations.</p>
        </div>
        <div className="mb-4 grid grid-cols-2 gap-2 rounded-2xl bg-white/70 p-1">
          <button onClick={() => {setTab("mine");setSelectedId(null);}} className={`rounded-xl px-3 py-3 text-sm font-bold ${tab==="mine" ? "bg-emerald-800 text-white shadow" : "text-emerald-900"}`}>My Subjects <span className="opacity-75">({mySubjectIds.length})</span></button>
          <button onClick={() => {setTab("all");setSelectedId(null);}} className={`rounded-xl px-3 py-3 text-sm font-bold ${tab==="all" ? "bg-emerald-800 text-white shadow" : "text-emerald-900"}`}>All Subjects <span className="opacity-75">({subjects.length})</span></button>
        </div>
        {!selected ? (
          visibleSubjects.length ? <div className="grid gap-3 sm:grid-cols-2">
            {visibleSubjects.map((subject, index) => (
              <button key={subject.id} onClick={() => setSelectedId(subject.id)} className="group flex min-w-0 items-center gap-3 rounded-2xl border border-white bg-white/90 p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md">
                <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-lg font-black ${index%3===0?"bg-amber-300 text-emerald-950":index%3===1?"bg-emerald-100 text-emerald-900":"bg-sky-100 text-sky-900"}`}>{subject.letter || subject.name.charAt(0)}</span>
                <span className="min-w-0 flex-1"><span className="block font-extrabold text-emerald-950">{subject.name}</span><span className="mt-1 block text-xs text-slate-600">Open topics and CBT practice</span></span>
                <span className="text-xl text-emerald-800">→</span>
              </button>
            ))}
          </div> : <Card className="py-7 text-center"><p className="font-bold text-emerald-950">{tab==="mine" ? "You have not selected any subjects yet." : "No subjects are available yet."}</p><p className="mt-1 text-sm text-slate-600">{tab==="mine" ? "Choose All Subjects to practise another subject." : "Please check back later."}</p></Card>
        ) : (
          <div className="space-y-4">
            <button onClick={() => setSelectedId(null)} className="rounded-full bg-white px-4 py-2 text-sm font-bold text-emerald-900 shadow-sm">← Back to subjects</button>
            <div className="rounded-2xl bg-white/90 p-4"><h3 className="text-xl font-extrabold text-emerald-950">{selected.name}</h3><p className="mt-1 text-sm text-slate-600">Select a topic to start practising.</p></div>
            {subjectWide.length > 0 && <section className="space-y-2"><h4 className="text-sm font-extrabold uppercase tracking-wide text-emerald-800">Subject-wide practice</h4>{subjectWide.map((exam,i)=><ExamCard key={exam.id} index={i} exam={{id:exam.id,title:exam.title,question_count:exam.question_count,duration_mins:exam.duration_mins,pass_mark:exam.pass_mark}} />)}</section>}
            {topicGroups.map(({topic,exams: topicExams})=><section key={topic.id} className="space-y-2"><h4 className="rounded-xl bg-emerald-100 px-3 py-2 font-bold text-emerald-950">{topic.title}</h4>{topicExams.map((exam,i)=><ExamCard key={exam.id} index={i} exam={{id:exam.id,title:exam.title,question_count:exam.question_count,duration_mins:exam.duration_mins,pass_mark:exam.pass_mark}} />)}</section>)}
            {unlisted.map((exam,i)=><ExamCard key={exam.id} index={i} exam={{id:exam.id,title:exam.title,question_count:exam.question_count,duration_mins:exam.duration_mins,pass_mark:exam.pass_mark}} />)}
            {!subjectWide.length && !topicGroups.length && !unlisted.length && <Card className="py-7 text-center"><p className="text-sm text-slate-600">No CBT examinations are available for this subject yet.</p></Card>}
            <Link href={`/subjects/${selected.slug}`} className="inline-flex text-sm font-bold text-emerald-800 underline">View subject lessons and materials</Link>
          </div>
        )}
      </section>
      <section className="space-y-3">
        <div><p className="text-xs font-extrabold uppercase tracking-[.16em] text-amber-800">Open practice</p><h2 className="text-xl font-extrabold text-[#073b31]">General CBT</h2><p className="text-sm text-slate-600">General examinations available to all students.</p></div>
        {general.length ? general.map((exam,i)=><ExamCard key={exam.id} index={i} exam={{id:exam.id,title:exam.title,question_count:exam.question_count,duration_mins:exam.duration_mins,pass_mark:exam.pass_mark}} />) : <Card className="py-6 text-center"><p className="text-sm text-text-muted">No general CBT examinations available yet.</p></Card>}
      </section>
    </div>
  );
}
