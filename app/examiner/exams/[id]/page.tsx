"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart3,
  CheckCircle2,
  Download,
  FileQuestion,
  Flag,
  KeyRound,
  Play,
  RefreshCw,
  Send,
  ShieldCheck,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Badge, Button, Card, Input, Label, Modal, Table, Tabs, Textarea, cn } from "@/components/ui";
import { api, post } from "@/lib/client/api";
import type {
  Announcement,
  Attempt,
  Dispute,
  Exam,
  ExamAnalytics,
  FairnessReport,
  Question,
} from "@/lib/shared/types";

type MonitorRow = {
  id: string;
  candidate: string;
  email: string;
  isSandbox: boolean;
  status: string;
  answered: number;
  total: number;
  flagged: number;
  tabBlurs: number;
  fullscreenExits: number;
  pasteCount: number;
  lastSeen: string;
  score?: number;
  events: Array<{ id: string; type: string; at: string; meta: Record<string, unknown> }>;
};

type EnrollmentRow = {
  id: string;
  examId: string;
  candidateId: string;
  status: string;
  user?: { id: string; name: string; email: string };
};

const detail = (id: string) => api<{ exam: Exam; questions: Question[]; announcements: Announcement[] }>(`/api/exams/${id}`);

export default function ExamDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const [tab, setTab] = React.useState("overview");
  const info = useQuery({ queryKey: ["exam", id], queryFn: () => detail(id) });
  const disputes = useQuery({ queryKey: ["exam-disputes", id], queryFn: () => api<{ disputes: Dispute[] }>(`/api/exams/${id}/disputes`) });
  const exam = info.data?.exam;

  if (info.isLoading) return <div className="py-20 text-center text-sm text-ink-muted">Loading exam…</div>;
  if (!exam) return <div className="py-20 text-center text-sm text-red-600">Exam not found.</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link href="/examiner/exams" className="text-xs text-ink-muted hover:text-teal">← All exams</Link>
          <h1 className="mt-1 font-serif text-3xl font-bold">{exam.title}</h1>
          <p className="mt-1 text-sm text-ink-muted">
            {new Date(exam.startAt).toLocaleString()} → {new Date(exam.endAt).toLocaleString()} · {exam.durationMin} min · {exam.totalMarks} marks
          </p>
        </div>
        <div className="flex gap-2">
          <Link href={`/api/reports/exam/${id}`}><Button variant="outline" size="sm"><Download size={15} /> PDF report</Button></Link>
          <Button variant="teal" size="sm" onClick={async () => {
            try { await post(`/api/exams/${id}/publish`); toast.success("Published"); info.refetch(); }
            catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
          }} disabled={exam.isPublished}><Play size={15} /> {exam.isPublished ? "Published" : "Publish"}</Button>
        </div>
      </div>

      <Card className="overflow-hidden">
        <Tabs
          active={tab}
          onChange={setTab}
          tabs={[
            { id: "overview", label: "Overview" },
            { id: "questions", label: "Questions", count: info.data?.questions.length },
            { id: "candidates", label: "Candidates" },
            { id: "monitor", label: "Live monitor" },
            { id: "analytics", label: "Analytics" },
            { id: "disputes", label: "Disputes", count: disputes.data?.disputes.length },
            { id: "integrity", label: "Integrity" },
          ]}
        />
        <div className="p-6">
          {tab === "overview" && <Overview exam={exam} info={info} />}
          {tab === "questions" && <Questions id={id} questions={info.data?.questions ?? []} refetch={info.refetch} />}
          {tab === "candidates" && <Candidates id={id} />}
          {tab === "monitor" && <Monitor id={id} />}
          {tab === "analytics" && <Analytics id={id} />}
          {tab === "disputes" && <Disputes id={id} items={disputes.data?.disputes ?? []} refetch={disputes.refetch} />}
          {tab === "integrity" && <Integrity id={id} exam={exam} />}
        </div>
      </Card>
    </div>
  );
}

function Overview({
  exam,
  info,
}: {
  exam: Exam;
  info: { refetch: () => unknown };
}) {
  const [announcement, setAnnouncement] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const act = async (path: string, body?: unknown, message = "Saved") => {
    setBusy(true);
    try {
      await post(path, body);
      toast.success(message);
      info.refetch();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Action failed");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        <div className="prose-note rounded-xl border border-paper-line p-4 text-sm">
          <h3 className="mt-0">Candidate instructions</h3>
          <p>{exam.instructions || "No instructions provided."}</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Card className="p-4"><p className="text-xs text-ink-muted">Seed commitment</p><p className="mt-1 break-all font-mono text-[11px]">{exam.seedCommitment.slice(0, 24)}…</p></Card>
          <Card className="p-4"><p className="text-xs text-ink-muted">Grace window</p><p className="mt-1 font-semibold">{exam.graceSec} seconds</p></Card>
          <Card className="p-4"><p className="text-xs text-ink-muted">Pass mark</p><p className="mt-1 font-semibold">{exam.passPercent}%</p></Card>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" loading={busy} onClick={() => act(`/api/exams/${exam.id}/results`, { published: !exam.resultsPublished }, exam.resultsPublished ? "Results hidden" : "Results published")}>
            {exam.resultsPublished ? "Hide results" : "Publish results"}
          </Button>
          <Button variant="outline" size="sm" loading={busy} onClick={async () => {
            try {
              const data = await post<{ attemptId: string }>(`/api/exams/${exam.id}/sandbox`);
              toast.success("Sandbox attempt started — excluded from statistics");
              window.open(`/candidate/attempts/${data.attemptId}`, "_blank");
            } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
          }}><KeyRound size={15} /> Open sandbox</Button>
        </div>
      </div>
      <div>
        <p className="mb-2 text-sm font-semibold">Announcements</p>
        <div className="space-y-2">
          {(info as unknown as { data?: { announcements?: Announcement[] } }).data?.announcements?.slice(0, 5).map((a) => (
            <div key={a.id} className="rounded-lg bg-ink/[0.03] p-3 text-xs">
              <p>{a.message}</p>
              <p className="mt-1 text-[10px] text-ink-muted">{new Date(a.at).toLocaleString()}</p>
            </div>
          ))}
        </div>
        <div className="mt-3 space-y-2">
          <Textarea rows={3} value={announcement} onChange={(e) => setAnnouncement(e.target.value)} placeholder="Message to all candidates" />
          <Button size="sm" variant="teal" className="w-full" disabled={!announcement.trim()} onClick={async () => {
            try { await post(`/api/exams/${exam.id}/announcements`, { message: announcement }); setAnnouncement(""); toast.success("Announcement sent"); info.refetch(); }
            catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
          }}><Send size={14} /> Send announcement</Button>
        </div>
      </div>
    </div>
  );
}

function Questions({ id, questions, refetch }: { id: string; questions: Question[]; refetch: () => unknown }) {
  const [pick, setPick] = React.useState<string[]>([]);
  const bank = useQuery({ queryKey: ["questions-all"], queryFn: () => api<{ questions: Question[] }>("/api/questions") });
  const attached = new Set(questions.map((q) => q.id));
  const available = (bank.data?.questions ?? []).filter((q) => !attached.has(q.id));
  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-dashed border-paper-line p-4">
        <p className="mb-3 text-sm font-semibold">Attach questions from the bank</p>
        <div className="scroll-thin max-h-44 space-y-1 overflow-y-auto">
          {available.length === 0 && <p className="text-xs text-ink-muted">All bank questions are attached.</p>}
          {available.map((q) => (
            <label key={q.id} className="flex cursor-pointer items-start gap-2 rounded-lg p-2 text-sm hover:bg-ink/[0.03]">
              <input type="checkbox" checked={pick.includes(q.id)} onChange={() => setPick((p) => p.includes(q.id) ? p.filter((x) => x !== q.id) : [...p, q.id])} />
              <span className="line-clamp-1">{q.text}</span>
              <Badge tone={q.type === "WRITTEN" ? "amber" : "neutral"}>{q.type.toLowerCase()}</Badge>
            </label>
          ))}
        </div>
        <Button className="mt-3" size="sm" variant="teal" disabled={pick.length === 0} onClick={async () => {
          try { await post(`/api/exams/${id}/questions`, { questionIds: pick }); setPick([]); toast.success("Questions attached"); refetch(); }
          catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
        }}>Attach {pick.length || ""} questions</Button>
      </div>
      <Table headers={["Question", "Type", "Level", "Marks"]}>
        {questions.map((q) => (
          <tr key={q.id}><td className="px-3 py-3 text-sm">{q.text}</td><td className="px-3 py-3 text-xs">{q.type.toLowerCase()}</td><td className="px-3 py-3"><Badge>{["", "easy", "medium", "hard"][q.difficulty]}</Badge></td><td className="px-3 py-3 text-sm">{q.marks}</td></tr>
        ))}
      </Table>
    </div>
  );
}

function Candidates({ id }: { id: string }) {
  const enrollments = useQuery({ queryKey: ["enrollments", id], queryFn: () => api<{ enrollments: EnrollmentRow[] }>(`/api/exams/${id}/enroll`) });
  const [emails, setEmails] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-paper-line p-4">
        <Label>Enroll candidates (one email per line)</Label>
        <Textarea rows={3} value={emails} onChange={(e) => setEmails(e.target.value)} placeholder="student1@exam.demo" />
        <Button className="mt-3" size="sm" variant="teal" loading={busy} onClick={async () => {
          const list = emails.split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean);
          if (!list.length) return;
          setBusy(true);
          try {
            const result = await post<{ added: string[]; skipped: string[] }>(`/api/exams/${id}/enroll`, { emails: list });
            toast.success(`${result.added.length} enrolled, ${result.skipped.length} skipped`);
            setEmails(""); enrollments.refetch();
          } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
          finally { setBusy(false); }
        }}>Enroll</Button>
      </div>
      <Table headers={["Candidate", "Email", "Status"]}>
        {(enrollments.data?.enrollments ?? []).map((row) => (
          <tr key={row.id}><td className="px-3 py-3 text-sm font-medium">{row.user?.name ?? "Unknown"}</td><td className="px-3 py-3 text-xs text-ink-muted">{row.user?.email}</td><td className="px-3 py-3"><Badge tone="green">{row.status.toLowerCase()}</Badge></td></tr>
        ))}
      </Table>
    </div>
  );
}

function Monitor({ id }: { id: string }) {
  const monitor = useQuery({
    queryKey: ["monitor", id],
    queryFn: () => api<{ attempts: MonitorRow[] }>(`/api/exams/${id}/monitor`),
    refetchInterval: 4000,
  });
  const [selected, setSelected] = React.useState<MonitorRow | null>(null);
  const [message, setMessage] = React.useState("");
  const [code, setCode] = React.useState<string | null>(null);
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-xs text-ink-muted"><RefreshCw size={13} className="animate-pulse" /> Live updates every 4 seconds</div>
      <Table headers={["Candidate", "Status", "Progress", "Flags", "Last seen", ""]}>
        {(monitor.data?.attempts ?? []).map((row) => (
          <tr key={row.id} className="hover:bg-ink/[0.02]">
            <td className="px-3 py-3"><p className="text-sm font-medium">{row.candidate}{row.isSandbox && <Badge className="ml-2" tone="amber">sandbox</Badge>}</p><p className="text-[11px] text-ink-muted">{row.email}</p></td>
            <td className="px-3 py-3"><Badge tone={row.status === "IN_PROGRESS" ? "green" : row.status === "GRADED" ? "teal" : "neutral"}>{row.status.toLowerCase().replace("_", " ")}</Badge></td>
            <td className="px-3 py-3 text-sm">{row.answered}/{row.total}</td>
            <td className="px-3 py-3"><Badge tone={row.flagged > 0 ? "amber" : "neutral"}><Flag size={11} /> {row.flagged}</Badge></td>
            <td className="px-3 py-3 text-xs text-ink-muted">{new Date(row.lastSeen).toLocaleTimeString()}</td>
            <td className="px-3 py-3 text-right"><Button size="sm" variant="ghost" onClick={() => setSelected(row)}>Evidence</Button></td>
          </tr>
        ))}
      </Table>
      <Modal open={!!selected} onClose={() => { setSelected(null); setCode(null); }} title={`Evidence · ${selected?.candidate ?? ""}`} wide>
        {selected && (
          <div className="space-y-4">
            <Link href={`/examiner/attempts/${selected.id}/grade`} className="link text-xs font-semibold">Grade written answers →</Link>
            <div className="grid grid-cols-4 gap-2 text-center text-xs">
              <Card className="p-3"><p className="text-ink-muted">Tab blur</p><p className="text-lg font-bold">{selected.tabBlurs}</p></Card>
              <Card className="p-3"><p className="text-ink-muted">Fullscreen</p><p className="text-lg font-bold">{selected.fullscreenExits}</p></Card>
              <Card className="p-3"><p className="text-ink-muted">Paste</p><p className="text-lg font-bold">{selected.pasteCount}</p></Card>
              <Card className="p-3"><p className="text-ink-muted">Score</p><p className="text-lg font-bold">{selected.score ?? "—"}</p></Card>
            </div>
            <div>
              <p className="mb-2 text-sm font-semibold">Incident timeline</p>
              <div className="scroll-thin max-h-52 space-y-1 overflow-y-auto">
                {selected.events.length === 0 && <p className="text-xs text-ink-muted">No events logged.</p>}
                {selected.events.map((e) => (
                  <div key={e.id} className="flex justify-between rounded-lg bg-ink/[0.03] px-3 py-2 text-xs"><span>{e.type.replaceAll("_", " ")}</span><span className="text-ink-muted">{new Date(e.at).toLocaleTimeString()}</span></div>
                ))}
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><Label>Log technical incident</Label><Textarea rows={2} value={message} onChange={(e) => setMessage(e.target.value)} /><Button size="sm" className="mt-2" onClick={async () => {
                try { await post(`/api/attempts/${selected.id}/incident`, { message }); toast.success("Incident logged"); setMessage(""); monitor.refetch(); }
                catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
              }}>Log incident</Button></div>
              <div><Label>Emergency unlock code (2 min)</Label><Button size="sm" variant="saffron" onClick={async () => {
                try { const data = await post<{ code: string }>(`/api/attempts/${selected.id}/unlock-code`); setCode(data.code); toast.success("Code issued"); }
                catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
              }}>Issue code</Button>{code && <p className="mt-2 rounded-lg bg-saffron/10 p-3 font-mono text-lg tracking-widest text-saffron">{code}</p>}</div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function Analytics({ id }: { id: string }) {
  const analytics = useQuery({ queryKey: ["analytics", id], queryFn: () => api<{ analytics: ExamAnalytics }>(`/api/exams/${id}/analytics`) });
  const fairness = useQuery({ queryKey: ["fairness", id], queryFn: () => api<{ report: FairnessReport }>(`/api/exams/${id}/fairness`) });
  const data = analytics.data?.analytics;
  if (!data) return <div className="py-10 text-center text-sm text-ink-muted">Loading analytics…</div>;
  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-4">
        {[{ l: "Average", v: data.average }, { l: "Highest", v: data.highest }, { l: "Lowest", v: data.lowest }, { l: "Pass rate", v: `${data.passRate}%` }].map((s) => (
          <Card key={s.l} className="p-4"><p className="text-xs text-ink-muted">{s.l}</p><p className="mt-1 font-serif text-2xl font-bold">{s.v}</p></Card>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-4">
          <p className="mb-3 text-sm font-semibold">Score distribution</p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.distribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5dfd2" />
                <XAxis dataKey="band" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#0f766e" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card className="p-4">
          <p className="mb-3 text-sm font-semibold">Paper fairness</p>
          {fairness.data?.report ? (
            <div className="space-y-2 text-sm">
              <p>Sampled papers: <strong>{fairness.data.report.papers}</strong></p>
              <p>Difficulty range: <strong>{fairness.data.report.min} – {fairness.data.report.max}</strong> (spread {fairness.data.report.spread})</p>
              <p>Within tolerance: <strong>{fairness.data.report.withinTolerance}/{fairness.data.report.papers}</strong></p>
              <div className="rounded-lg bg-teal/5 p-3 text-xs text-teal">Every paper is drawn from the same blueprint quotas and re-rolled until its balance is close to the mean.</div>
            </div>
          ) : <p className="text-sm text-ink-muted">Loading…</p>}
        </Card>
      </div>
      <Card className="p-4">
        <p className="mb-3 text-sm font-semibold">Question analytics</p>
        <Table headers={["Question", "Attempted", "% correct", "Skip rate", "Common wrong", "Difficulty index"]}>
          {data.questions.map((q) => (
            <tr key={q.questionId}>
              <td className="px-3 py-2 text-xs">{q.text}</td>
              <td className="px-3 py-2 text-xs">{q.attempted}</td>
              <td className="px-3 py-2 text-xs">{q.pctCorrect}%</td>
              <td className="px-3 py-2 text-xs">{q.skipRate}%</td>
              <td className="px-3 py-2 font-mono text-[10px]">{q.commonWrong}</td>
              <td className="px-3 py-2 text-xs">{q.difficultyIndex}</td>
            </tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}

function Disputes({ id, items, refetch }: { id: string; items: Dispute[]; refetch: () => unknown }) {
  const [open, setOpen] = React.useState<Dispute | null>(null);
  const detail = useQuery({
    queryKey: ["dispute", open?.id],
    enabled: !!open,
    queryFn: () => api<{ question?: { text: string; marks: number }; answer?: { selected: string[]; text: string; awarded: number }; events: Array<{ type: string; at: string }> }>(`/api/disputes/${open!.id}`),
  });
  const [resolution, setResolution] = React.useState("");
  const [manualScore, setManualScore] = React.useState<number | undefined>();
  return (
    <div>
      <Table headers={["Candidate", "Type", "Reason", "Status", ""]}>
        {items.map((d) => (
          <tr key={d.id}>
            <td className="px-3 py-3 text-sm">{d.candidate}</td>
            <td className="px-3 py-3 text-xs">{d.type}</td>
            <td className="px-3 py-3 text-xs text-ink-soft">{d.reason.slice(0, 70)}…</td>
            <td className="px-3 py-3"><Badge tone={d.status === "OPEN" ? "amber" : "teal"}>{d.status.toLowerCase()}</Badge></td>
            <td className="px-3 py-3 text-right"><Button size="sm" variant="ghost" onClick={() => setOpen(d)}>Review</Button></td>
          </tr>
        ))}
      </Table>
      {items.length === 0 && <p className="py-10 text-center text-sm text-ink-muted">No disputes raised yet.</p>}
      <Modal open={!!open} onClose={() => setOpen(null)} title="Dispute evidence" wide>
        {open && (
          <div className="space-y-4">
            <div className="rounded-xl bg-ink/[0.03] p-4 text-sm"><p className="font-semibold">{open.type}</p><p className="mt-1 text-ink-soft">{open.reason}</p></div>
            {detail.data?.question && <div className="text-sm"><p className="text-ink-muted">Question</p><p>{detail.data.question.text}</p><p className="mt-1 text-xs">Marks: {detail.data.question.marks}</p></div>}
            {detail.data?.answer && <div className="rounded-lg border border-paper-line p-3 text-sm"><p className="text-ink-muted">Candidate answer</p><p>{detail.data.answer.text || detail.data.answer.selected.join(", ") || "No answer"}</p></div>}
            <div>
              <p className="mb-2 text-sm font-semibold">Evidence timeline</p>
              <div className="scroll-thin max-h-40 space-y-1 overflow-y-auto">
                {(detail.data?.events ?? []).map((e, i) => <div key={i} className="flex justify-between rounded bg-ink/[0.03] px-3 py-2 text-xs"><span>{e.type.replaceAll("_", " ")}</span><span className="text-ink-muted">{new Date(e.at).toLocaleTimeString()}</span></div>)}
              </div>
            </div>
            <Textarea rows={2} value={resolution} onChange={(e) => setResolution(e.target.value)} placeholder="Resolution note" />
            <Input type="number" placeholder="Manual score (technical remedy)" value={manualScore ?? ""} onChange={(e) => setManualScore(e.target.value ? Number(e.target.value) : undefined)} />
            <div className="flex flex-wrap gap-2">
              {(["REJECT", "REGRADE", "AMBIGUOUS", "TECHNICAL"] as const).map((action) => (
                <Button key={action} size="sm" variant={action === "REJECT" ? "outline" : "teal"} onClick={async () => {
                  try {
                    await post(`/api/disputes/${open.id}`, { action, resolution: resolution || `${action} by examiner`, manualScore });
                    toast.success("Dispute resolved"); setOpen(null); setResolution(""); refetch();
                  } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
                }}>{action.toLowerCase()}</Button>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function Integrity({ id, exam }: { id: string; exam: Exam }) {
  const audit = useQuery({ queryKey: ["verify-exam", id], queryFn: () => api<{ valid: boolean; attempts: number; receipts: number; seedCommitment: string; seed?: string; brokenAttempts: string[] }>(`/api/verify/exam/${id}`) });
  const [tampered, setTampered] = React.useState<string | null>(null);
  const data = audit.data;
  return (
    <div className="space-y-5">
      <div className={cn("rounded-xl border p-5", data?.valid ? "border-teal/30 bg-teal/5" : "border-red-300 bg-red-50")}>
        <div className="flex items-center gap-2"><ShieldCheck size={20} className={data?.valid ? "text-teal" : "text-red-600"} /><p className="font-semibold">{data?.valid ? "Integrity chain intact" : "Integrity chain broken"}</p></div>
        <p className="mt-2 text-sm text-ink-soft">Checked {data?.attempts ?? 0} attempts and {data?.receipts ?? 0} signed receipts.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 text-sm">
        <Card className="p-4"><p className="text-xs text-ink-muted">Published seed commitment</p><p className="mt-1 break-all font-mono text-[11px]">{exam.seedCommitment}</p></Card>
        <Card className="p-4">
          <p className="text-xs text-ink-muted">Revealed seed</p>
          <p className="mt-1 break-all font-mono text-[11px]">{data?.seed ?? "Hidden until reveal"}</p>
          {!data?.seed && (
            <Button
              size="sm"
              variant="outline"
              className="mt-3"
              disabled={Date.now() <= new Date(exam.endAt).getTime()}
              onClick={async () => {
                try {
                  await post(`/api/exams/${id}/reveal`, {});
                  await audit.refetch();
                  toast.success("Seed revealed — the audit page can now regenerate papers");
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : "Failed");
                }
              }}
            >
              Reveal seed after exam
            </Button>
          )}
        </Card>
      </div>
      <div className="rounded-xl border border-dashed border-paper-line p-4 text-sm">
        <p className="font-semibold">Demo: detect tampering</p>
        <p className="mt-1 text-ink-muted">Edit a stored answer and watch the public verification turn red. This action is logged in the audit trail.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {data?.brokenAttempts.map((aid) => <Badge key={aid} tone="red">Broken: {aid}</Badge>)}
          <Button size="sm" variant="outline" onClick={async () => {
            const attempts = await api<{ attempts: MonitorRow[] }>(`/api/exams/${id}/monitor`);
            const target = attempts.attempts.find((a) => a.status !== "IN_PROGRESS");
            if (!target) { toast.error("No submitted attempt to tamper with"); return; }
            try { await post(`/api/demo/tamper/${target.id}`); setTampered(target.id); toast.success("Answer edited — chain should now be invalid"); audit.refetch(); }
            catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
          }}>Simulate edited row</Button>
        </div>
        {tampered && <Link href={`/verify/exam/${id}`} className="link mt-2 inline-block text-xs">Open public audit page →</Link>}
      </div>
      <div className="flex items-center gap-2 text-xs text-ink-muted"><BarChart3 size={14} /> Hash chain records include every answer save and integrity event. Receipts are HMAC-signed server-side.</div>
    </div>
  );
}
