"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { saveMySubjects } from "@/lib/actions/student/subjects";
import SubjectCard from "@/components/student/SubjectCard";
import Card from "@/components/ui/Card";
import Section from "@/components/ui/Section";
import Button from "@/components/ui/Button";
import { cn } from "@/lib/utils";

export type SubjectRow = {
  id: string;
  name: string;
  slug: string;
  description?: string;
  letter: string;
  color?: string;
  bgColor?: string;
  topicCount?: number;
  coverUrl?: string | null;
};

/**
 * Subjects browser with the personalisation tabs from the reference flow:
 * "My Subjects" (picked at registration) vs "All Subjects".
 */
export default function SubjectsTabs({
  mine,
  all,
  hasPicks,
}: {
  mine: SubjectRow[];
  all: SubjectRow[];
  hasPicks: boolean;
}) {
  const router = useRouter();
  const [tab, setTab] = useState("mine");
  const [q, setQ] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>(mine.map((subject) => subject.id));
  const [savingId, setSavingId] = useState<string | null>(null);
  const [saveError, setSaveError] = useState("");
  async function toggleSubject(id: string) {
    const next = selectedIds.includes(id) ? selectedIds.filter((value) => value !== id) : [...selectedIds, id];
    setSavingId(id); setSaveError("");
    const result = await saveMySubjects(next);
    if (result.error) setSaveError(result.error);
    else { setSelectedIds(next); router.refresh(); }
    setSavingId(null);
  }

  const list = tab === "mine" ? mine : all;
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? list.filter((x) => x.name.toLowerCase().includes(s)) : list;
  }, [list, q]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button type="button" onClick={() => setTab("mine")} aria-pressed={tab === "mine"}
          className={cn("group rounded-2xl border p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md", tab === "mine" ? "border-emerald-700 bg-gradient-to-br from-emerald-100 to-white ring-2 ring-emerald-200" : "border-emerald-100 bg-white")}>
          <span className="flex items-center justify-between gap-2"><span className="text-base font-extrabold text-emerald-950">My Subjects</span><span className="rounded-full bg-emerald-800 px-2.5 py-1 text-xs font-bold text-white">{mine.length}</span></span>
          <span className="mt-1 block text-sm text-slate-600">Open the subjects you selected for your studies.</span>
          <span className="mt-3 inline-flex text-xs font-extrabold text-emerald-800">View my subjects →</span>
        </button>
        <button type="button" onClick={() => setTab("all")} aria-pressed={tab === "all"}
          className={cn("group rounded-2xl border p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md", tab === "all" ? "border-amber-500 bg-gradient-to-br from-amber-100 to-white ring-2 ring-amber-200" : "border-amber-100 bg-white")}>
          <span className="flex items-center justify-between gap-2"><span className="text-base font-extrabold text-emerald-950">All Subjects</span><span className="rounded-full bg-amber-400 px-2.5 py-1 text-xs font-bold text-emerald-950">{all.length}</span></span>
          <span className="mt-1 block text-sm text-slate-600">Explore every subject available on ExamBridge.</span>
          <span className="mt-3 inline-flex text-xs font-extrabold text-emerald-800">Explore all subjects →</span>
        </button>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-3">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search…"
          className="h-10 w-full sm:w-52 px-3.5 rounded-xl border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
          aria-label="Search subjects"
        />
      </div>

      {saveError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{saveError}</p>}
      {tab === "mine" && selectedIds.length === 0 ? (
        <Card className="text-center py-10" tint="green">
          <p className="font-heading font-bold text-text-primary">
            No subjects selected yet
          </p>
          <p className="text-sm text-text-secondary mt-1 max-w-xs mx-auto">
            Pick the subjects you are studying so your dashboard, CBT and
            progress follow you.
          </p>
          <Button size="sm" onClick={() => setTab("all")}>Choose subjects</Button>
        </Card>
      ) : filtered.length === 0 ? (
        <Card className="text-center py-10" tint="green">
          <p className="text-sm text-text-muted">
            {q ? `No subjects match “${q}”.` : "No subjects yet. Check back soon."}
          </p>
        </Card>
      ) : (
        <Section
          title={tab === "mine" ? "My subjects" : "All subjects"}
          subtitle={
            tab === "mine"
              ? "Your selected subjects — studied first."
              : "Everything published on the platform."
          }
          goldBar
          tint="green"
        >
          <div
            className={cn(
              "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
            )}
          >
            {filtered.map((s, idx) => {
              const chosen = selectedIds.includes(s.id);
              return <div key={`${tab}-${s.id}`} className="space-y-2">
                <SubjectCard index={idx} subject={{
                  id: s.id, name: s.name, slug: s.slug, description: s.description || "",
                  letter: s.letter, color: s.color, bgColor: s.bgColor,
                  topicCount: s.topicCount, coverUrl: s.coverUrl,
                }} />
                <Button size="sm" variant={chosen ? "outline" : undefined} fullWidth
                  disabled={savingId === s.id || (chosen && selectedIds.length === 1)}
                  onClick={() => void toggleSubject(s.id)}>
                  {savingId === s.id ? "Saving…" : chosen ? "Remove from My Subjects" : "Add to My Subjects"}
                </Button>
              </div>;
            })}
          </div>
        </Section>
      )}
    </div>
  );
}
