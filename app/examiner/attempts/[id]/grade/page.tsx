"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Badge, Button, Card, Input, Label, Textarea } from "@/components/ui";
import { api, post } from "@/lib/client/api";

type Written = {
  questionId: string;
  text: string;
  marks: number;
  answer?: { text: string; awarded: number; feedback: string };
};

export default function GradePage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const data = useQuery({
    queryKey: ["grade", id],
    queryFn: () => api<{ written: Written[]; pending: Written[] }>(`/api/attempts/${id}/grade`),
  });
  const [values, setValues] = React.useState<Record<string, { awarded: string; feedback: string }>>({});
  const [busy, setBusy] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!data.data) return;
    setValues(Object.fromEntries(data.data.written.map((q) => [q.questionId, {
      awarded: String(q.answer?.awarded ?? 0),
      feedback: q.answer?.feedback ?? "",
    }])));
  }, [data.data]);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link href="/examiner/exams" className="text-xs text-ink-muted hover:text-teal">← Back to exams</Link>
        <h1 className="mt-1 font-serif text-3xl font-bold">Manual grading</h1>
        <p className="mt-1 text-sm text-ink-muted">Written answers only. Grades are validated against the question&apos;s maximum marks.</p>
      </div>
      <Card className="p-6">
        {data.isLoading && <p className="text-sm text-ink-muted">Loading…</p>}
        {(data.data?.written.length ?? 0) === 0 && !data.isLoading && <p className="text-sm text-ink-muted">This paper has no written questions.</p>}
        <div className="space-y-5">
          {data.data?.written.map((q) => (
            <div key={q.questionId} className="rounded-xl border border-paper-line p-4">
              <div className="mb-2 flex items-start justify-between gap-3">
                <p className="text-sm font-semibold">{q.text}</p>
                <Badge tone={q.answer?.feedback ? "green" : "amber"}>{q.answer?.feedback ? "graded" : "pending"}</Badge>
              </div>
              <div className="rounded-lg bg-ink/[0.03] p-3 text-sm text-ink-soft">{q.answer?.text || "No answer submitted."}</div>
              <div className="mt-3 grid gap-3 sm:grid-cols-[120px_1fr]">
                <div><Label>Awarded / {q.marks}</Label><Input type="number" min={0} max={q.marks} value={values[q.questionId]?.awarded ?? "0"} onChange={(e) => setValues((v) => ({ ...v, [q.questionId]: { ...v[q.questionId]!, awarded: e.target.value } }))} /></div>
                <div><Label>Feedback</Label><Textarea rows={2} value={values[q.questionId]?.feedback ?? ""} onChange={(e) => setValues((v) => ({ ...v, [q.questionId]: { ...v[q.questionId]!, feedback: e.target.value } }))} /></div>
              </div>
              <Button className="mt-3" size="sm" variant="teal" loading={busy === q.questionId} onClick={async () => {
                setBusy(q.questionId);
                try {
                  await post(`/api/attempts/${id}/grade`, {
                    questionId: q.questionId,
                    awarded: Number(values[q.questionId]?.awarded ?? 0),
                    feedback: values[q.questionId]?.feedback ?? "",
                  });
                  toast.success("Grade saved"); data.refetch();
                } catch (error) { toast.error(error instanceof Error ? error.message : "Failed"); }
                finally { setBusy(null); }
              }}>Save grade</Button>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
