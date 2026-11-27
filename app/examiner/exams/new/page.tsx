"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Check, Eye } from "lucide-react";
import { toast } from "sonner";
import { Badge, Button, Card, Input, Label, Textarea, cn } from "@/components/ui";
import { api, post } from "@/lib/client/api";
import type { Category, Question } from "@/lib/shared/types";

const steps = ["Details", "Questions", "Blueprint", "Review"];

const localInput = (iso: string) => {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export default function NewExamPage() {
  const router = useRouter();
  const [step, setStep] = React.useState(0);
  const [title, setTitle] = React.useState("");
  const [instructions, setInstructions] = React.useState("Answer all questions. The timer is server-controlled.");
  const [start, setStart] = React.useState(localInput(new Date(Date.now() + 60_000).toISOString()));
  const [end, setEnd] = React.useState(localInput(new Date(Date.now() + 61 * 60_000).toISOString()));
  const [duration, setDuration] = React.useState(30);
  const [grace, setGrace] = React.useState(30);
  const [passPercent, setPassPercent] = React.useState(40);
  const [shuffleQuestions, setShuffleQuestions] = React.useState(true);
  const [shuffleOptions, setShuffleOptions] = React.useState(true);
  const [selected, setSelected] = React.useState<string[]>([]);
  const [blueprint, setBlueprint] = React.useState<Record<string, { easy: number; medium: number; hard: number }>>({});
  const [saving, setSaving] = React.useState(false);

  const questions = useQuery({ queryKey: ["questions-all"], queryFn: () => api<{ questions: Question[] }>("/api/questions") });
  const categories = useQuery({ queryKey: ["categories"], queryFn: () => api<{ categories: Category[] }>("/api/categories") });
  const all = questions.data?.questions ?? [];

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      const q = all.find((x) => x.id === id);
      if (q) {
        setBlueprint((bp) => {
          const current = bp[q.categoryId] ?? { easy: 0, medium: 0, hard: 0 };
          const key = (["easy", "medium", "hard"] as const)[q.difficulty - 1]!;
          const delta = prev.includes(id) ? -1 : 1;
          return { ...bp, [q.categoryId]: { ...current, [key]: Math.max(0, current[key] + delta) } };
        });
      }
      return next;
    });
  };

  const submit = async (publish: boolean) => {
    if (!title.trim() || selected.length === 0) {
      toast.error("Add a title and select at least one question");
      return;
    }
    setSaving(true);
    try {
      const created = await post<{ exam: { id: string } }>("/api/exams", {
        title,
        instructions,
        startAt: new Date(start).toISOString(),
        endAt: new Date(end).toISOString(),
        durationMin: duration,
        graceSec: grace,
        passPercent,
        shuffleQuestions,
        shuffleOptions,
        blueprint,
        questionIds: selected,
      });
      if (publish) await post(`/api/exams/${created.exam.id}/publish`);
      toast.success(publish ? "Exam created and published" : "Exam saved as draft");
      router.push(`/examiner/exams/${created.exam.id}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save exam");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <button onClick={() => router.back()} className="mb-3 inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink"><ArrowLeft size={15} /> Back</button>
        <h1 className="font-serif text-3xl font-bold">Create an exam</h1>
        <p className="mt-1 text-sm text-ink-muted">Four short steps. Nothing is published until you say so.</p>
      </div>

      <div className="flex items-center gap-2">
        {steps.map((label, i) => (
          <React.Fragment key={label}>
            <div className="flex items-center gap-2">
              <div className={cn("grid h-7 w-7 place-items-center rounded-full text-xs font-bold", i < step ? "bg-teal text-white" : i === step ? "bg-ink text-white" : "bg-ink/5 text-ink-muted")}>
                {i < step ? <Check size={14} /> : i + 1}
              </div>
              <span className={cn("text-xs font-semibold", i === step ? "text-ink" : "text-ink-muted")}>{label}</span>
            </div>
            {i < steps.length - 1 && <div className={cn("h-px flex-1", i < step ? "bg-teal" : "bg-paper-line")} />}
          </React.Fragment>
        ))}
      </div>

      <Card className="p-6">
        {step === 0 && (
          <div className="space-y-4">
            <div><Label>Exam title</Label><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Midterm Assessment — Fall 2026" /></div>
            <div><Label>Instructions for candidates</Label><Textarea value={instructions} onChange={(e) => setInstructions(e.target.value)} /></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><Label>Starts</Label><Input type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} /></div>
              <div><Label>Ends</Label><Input type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} /></div>
              <div><Label>Duration (minutes)</Label><Input type="number" min={1} value={duration} onChange={(e) => setDuration(Number(e.target.value))} /></div>
              <div><Label>Grace period (seconds)</Label><Input type="number" min={0} value={grace} onChange={(e) => setGrace(Number(e.target.value))} /></div>
            </div>
            <div className="flex flex-wrap gap-5 text-sm">
              <label className="flex items-center gap-2"><input type="checkbox" checked={shuffleQuestions} onChange={(e) => setShuffleQuestions(e.target.checked)} /> Shuffle questions</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={shuffleOptions} onChange={(e) => setShuffleOptions(e.target.checked)} /> Shuffle options</label>
            </div>
          </div>
        )}

        {step === 1 && (
          <div>
            <p className="mb-4 text-sm text-ink-muted">Choose questions from your bank. Selected: <strong>{selected.length}</strong></p>
            <div className="scroll-thin max-h-[420px] space-y-2 overflow-y-auto pr-1">
              {all.map((q) => {
                const active = selected.includes(q.id);
                return (
                  <button key={q.id} onClick={() => toggle(q.id)} className={cn("flex w-full items-start gap-3 rounded-xl border p-3 text-left transition", active ? "border-teal bg-teal/5" : "border-paper-line hover:border-teal/40")}>
                    <span className={cn("mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded border text-[10px]", active ? "border-teal bg-teal text-white" : "border-ink/20")}>{active && <Check size={12} />}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">{q.text}</span>
                      <span className="mt-1 flex gap-2 text-[11px] text-ink-muted">
                        <Badge tone={q.difficulty === 1 ? "green" : q.difficulty === 2 ? "amber" : "red"}>{["", "easy", "medium", "hard"][q.difficulty]}</Badge>
                        <span>{q.type.toLowerCase()}</span><span>{q.marks} marks</span>
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 2 && (
          <div>
            <p className="mb-4 text-sm text-ink-muted">Set how many questions of each difficulty each paper should draw. Papers are re-drawn until their difficulty balance is close to the mean.</p>
            <div className="space-y-3">
              {(categories.data?.categories ?? []).map((cat) => {
                const quota = blueprint[cat.id] ?? { easy: 0, medium: 0, hard: 0 };
                const available = all.filter((q) => selected.includes(q.id) && q.categoryId === cat.id);
                if (available.length === 0 && quota.easy + quota.medium + quota.hard === 0) return null;
                return (
                  <div key={cat.id} className="rounded-xl border border-paper-line p-4">
                    <div className="mb-3 flex items-center justify-between"><p className="font-semibold">{cat.name}</p><p className="text-xs text-ink-muted">{available.length} selected questions</p></div>
                    <div className="grid grid-cols-3 gap-3">
                      {(["easy", "medium", "hard"] as const).map((level) => {
                        const pool = available.filter((q) => q.difficulty === (level === "easy" ? 1 : level === "medium" ? 2 : 3)).length;
                        return (
                          <div key={level}>
                            <Label className="capitalize">{level} (max {pool})</Label>
                            <Input type="number" min={0} max={pool} value={quota[level]} onChange={(e) => setBlueprint((bp) => ({ ...bp, [cat.id]: { ...quota, [level]: Number(e.target.value) } }))} />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div className="rounded-xl bg-teal/5 p-4 text-sm">
              <p className="font-semibold text-teal">Ready to review</p>
              <p className="mt-1 text-ink-soft">The seed commitment is generated when you save. Candidates receive papers with no answer key, and the timer starts only when they enter.</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 text-sm">
              <div><p className="text-ink-muted">Title</p><p className="font-semibold">{title}</p></div>
              <div><p className="text-ink-muted">Duration</p><p className="font-semibold">{duration} minutes</p></div>
              <div><p className="text-ink-muted">Window</p><p className="font-semibold">{new Date(start).toLocaleString()} → {new Date(end).toLocaleString()}</p></div>
              <div><p className="text-ink-muted">Questions</p><p className="font-semibold">{selected.length}</p></div>
              <div><p className="text-ink-muted">Pass mark</p><Input type="number" min={0} max={100} value={passPercent} onChange={(e) => setPassPercent(Number(e.target.value))} className="mt-1 max-w-32" /></div>
            </div>
            <div className="flex flex-wrap gap-2"><Eye size={16} className="text-ink-muted" /><span className="text-xs text-ink-muted">Publishing freezes the seed commitment and opens enrollment entry.</span></div>
          </div>
        )}

        <div className="mt-7 flex justify-between border-t border-paper-line pt-5">
          <Button variant="ghost" onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0}><ArrowLeft size={15} /> Back</Button>
          <div className="flex gap-2">
            {step === 3 ? (
              <>
                <Button variant="outline" loading={saving} onClick={() => submit(false)}>Save draft</Button>
                <Button variant="teal" loading={saving} onClick={() => submit(true)}>Create & publish</Button>
              </>
            ) : (
              <Button variant="teal" onClick={() => setStep(Math.min(3, step + 1))}>Continue <ArrowRight size={15} /></Button>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}
