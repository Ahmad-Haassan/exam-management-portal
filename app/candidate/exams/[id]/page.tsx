"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowRight, Clock, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Badge, Button, Card, Label } from "@/components/ui";
import { api, post } from "@/lib/client/api";
import type { Announcement, Exam, Question } from "@/lib/shared/types";

export default function ExamInstructionsPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const router = useRouter();
  const [ack, setAck] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const info = useQuery({
    queryKey: ["candidate-exam", id],
    queryFn: () => api<{ exam: Exam; questions: Question[]; announcements: Announcement[] }>(`/api/exams/${id}`),
  });
  const exam = info.data?.exam;

  const start = async () => {
    setBusy(true);
    try {
      const data = await post<{ attemptId: string }>(`/api/exams/${id}/attempts`);
      await post(`/api/attempts/${data.attemptId}/events`, { type: "RESUME", meta: { source: "entry" } });
      router.push(`/candidate/attempts/${data.attemptId}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not enter exam");
    } finally {
      setBusy(false);
    }
  };

  if (info.isLoading) return <div className="py-20 text-center text-sm text-ink-muted">Loading exam…</div>;
  if (!exam) return <div className="py-20 text-center text-sm text-red-600">Exam unavailable.</div>;

  const open = Date.now() >= new Date(exam.startAt).getTime() && Date.now() <= new Date(exam.endAt).getTime();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href="/candidate" className="text-xs text-ink-muted hover:text-teal">← My exams</Link>
      <Card className="p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal">Exam briefing</p>
            <h1 className="mt-1 font-serif text-3xl font-bold">{exam.title}</h1>
          </div>
          <Badge tone={open ? "green" : "neutral"}>{open ? "window open" : "window closed"}</Badge>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          {[{ icon: Clock, label: "Duration", value: `${exam.durationMin} min` }, { icon: ShieldCheck, label: "Total marks", value: `${exam.totalMarks}` }, { icon: AlertTriangle, label: "Grace", value: `${exam.graceSec}s` }].map((s) => (
            <div key={s.label} className="rounded-xl bg-ink/[0.03] p-4"><s.icon size={16} className="text-teal" /><p className="mt-2 text-xs text-ink-muted">{s.label}</p><p className="font-semibold">{s.value}</p></div>
          ))}
        </div>
        <div className="prose-note mt-6 text-sm"><h3 className="mt-0">Instructions</h3><p>{exam.instructions || "No special instructions."}</p></div>
        <div className="mt-4 rounded-xl border border-saffron/30 bg-saffron/5 p-4 text-sm">
          <p className="font-semibold">Integrity notice — indicators, not proof</p>
          <p className="mt-1 text-ink-soft">Tab blur, fullscreen exit and paste events are logged as soft indicators. No camera or screen data is collected. The server clock controls your deadline; reconnecting never adds time.</p>
        </div>
        {(info.data?.announcements ?? []).length > 0 && (
          <div className="mt-4 space-y-2">
            <p className="text-sm font-semibold">Announcements</p>
            {info.data?.announcements.map((a) => <div key={a.id} className="rounded-lg bg-ink/[0.03] p-3 text-xs"><p>{a.message}</p><p className="mt-1 text-[10px] text-ink-muted">{new Date(a.at).toLocaleString()}</p></div>)}
          </div>
        )}
        <label className="mt-6 flex items-start gap-3 text-sm">
          <input type="checkbox" className="mt-1" checked={ack} onChange={(e) => setAck(e.target.checked)} />
          <span>I have read the instructions and the integrity policy. I understand the timer is server-controlled.</span>
        </label>
        <Button className="mt-4 w-full" variant="teal" size="lg" disabled={!ack || !open} loading={busy} onClick={start}>Enter exam <ArrowRight size={16} /></Button>
        {!open && <p className="mt-2 text-center text-xs text-red-600">You can only enter during the published window.</p>}
      </Card>
    </div>
  );
}
