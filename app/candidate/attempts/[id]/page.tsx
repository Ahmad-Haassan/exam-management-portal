"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  CloudOff,
  Expand,
  Flag,
  KeyRound,
  Lock,
  Maximize2,
  PenLine,
  Send,
  ShieldCheck,
  Wifi,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import { Crossfade, EASE_OUT } from "@/components/Motion";
import { Badge, Button, Card, Modal, Textarea, cn } from "@/components/ui";
import { api, post } from "@/lib/client/api";
import { useAuth } from "@/lib/client/auth";
import { useNetwork } from "@/lib/client/network";
import {
  flushQueue,
  getOfflineScratch,
  getQueue,
  queueAnswer,
  saveOfflineScratch,
  type QueuedAnswer,
} from "@/lib/client/offline";
import type { PublicQuestion } from "@/lib/shared/types";

type AttemptMeta = {
  id: string;
  examId: string;
  status: string;
  startedAt: string;
  deadlineAt: string;
  verifyCode: string;
  totalMarks: number;
  isSandbox: boolean;
};

type AnswerState = {
  questionId: string;
  selected: string[];
  text: string;
  marked: boolean;
  clientSeq: number;
  savedAt: string;
};

type AttemptPayload = {
  attempt: AttemptMeta;
  questions: PublicQuestion[];
  answers: AnswerState[];
};

function formatTime(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${h > 0 ? `${h}:` : ""}${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function ExamWorkspace() {
  const params = useParams<{ id: string }>();
  const attemptId = params.id;
  const router = useRouter();
  const { user } = useAuth();
  const network = useNetwork();

  const [loading, setLoading] = React.useState(true);
  const [attempt, setAttempt] = React.useState<AttemptMeta | null>(null);
  const [questions, setQuestions] = React.useState<PublicQuestion[]>([]);
  const [answers, setAnswers] = React.useState<Record<string, AnswerState>>({});
  const [current, setCurrent] = React.useState(0);
  const [remaining, setRemaining] = React.useState(0);
  const [offset, setOffset] = React.useState(0);
  const [saveState, setSaveState] = React.useState<"saved" | "saving" | "offline">("saved");
  const [queued, setQueued] = React.useState(0);
  const [unlocked, setUnlocked] = React.useState(false);
  const [lockPrompt, setLockPrompt] = React.useState(false);
  const [unlockOpen, setUnlockOpen] = React.useState(false);
  const [unlockCode, setUnlockCode] = React.useState("");
  const [submitOpen, setSubmitOpen] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [scratch, setScratch] = React.useState<{ content: string; strokes: unknown[] }>({ content: "", strokes: [] });
  const [scratchOpen, setScratchOpen] = React.useState(false);
  const [scratchTab, setScratchTab] = React.useState<"text" | "draw">("text");

  const saveTimer = React.useRef<number | null>(null);
  const scratchTimer = React.useRef<number | null>(null);
  const wasFullscreen = React.useRef(false);
  const finished = React.useRef(false);

  const logEvent = React.useCallback(
    (type: string, meta: Record<string, unknown> = {}) => {
      void post(`/api/attempts/${attemptId}/events`, { type, meta }).catch(() => undefined);
    },
    [attemptId],
  );

  const syncNow = React.useCallback(async () => {
    if (!navigator.onLine) {
      setSaveState("offline");
      return;
    }
    try {
      const count = await flushQueue(attemptId, (items) =>
        post<{ receipts: Array<{ id: string; attemptId: string; questionId: string; clientSeq: number; answerHash: string; serverTime: string; sig: string }> }>(
          `/api/attempts/${attemptId}/answers`,
          { answers: items },
        ).then((r) => r.receipts),
      );
      if (count) setSaveState("saved");
      setQueued((await getQueue(attemptId)).length);
    } catch {
      setSaveState("offline");
    }
  }, [attemptId]);

  React.useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const payload = await api<AttemptPayload>(`/api/attempts/${attemptId}`);
        if (!alive) return;
        setAttempt(payload.attempt);
        setQuestions(payload.questions);
        const serverAnswers: Record<string, AnswerState> = {};
        for (const a of payload.answers) {
          serverAnswers[a.questionId] = { questionId: a.questionId, selected: a.selected, text: a.text, marked: a.marked, clientSeq: a.clientSeq, savedAt: a.savedAt };
        }
        const queuedAnswers = await getQueue(attemptId);
        for (const q of queuedAnswers) {
          const existing = serverAnswers[q.questionId];
          if (!existing || q.clientSeq > existing.clientSeq) {
            serverAnswers[q.questionId] = q;
          }
        }
        setAnswers(serverAnswers);
        setQueued(queuedAnswers.length);
        const localScratch = await getOfflineScratch(attemptId);
        if (localScratch) setScratch(localScratch);
        else {
          const s = await api<{ scratchpad: { content: string; strokes: unknown[] } }>(`/api/attempts/${attemptId}/scratchpad`).catch(() => null);
          if (s) setScratch(s.scratchpad);
        }

        const time = await api<{ now: number }>("/api/time");
        if (!alive) return;
        setOffset(time.now - Date.now());
        const resume = await post<{ deadlineAt: string; serverNow: number }>(`/api/attempts/${attemptId}/resume`).catch(() => null);
        if (resume && alive) {
          setAttempt((a) => (a ? { ...a, deadlineAt: resume.deadlineAt } : a));
          setOffset(resume.serverNow - Date.now());
        }
        if (payload.attempt.status !== "IN_PROGRESS") {
          router.replace(`/candidate/results`);
        }
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Could not load exam");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [attemptId, router]);

  // Server-authoritative countdown
  React.useEffect(() => {
    if (!attempt) return;
    const tick = () => {
      const left = new Date(attempt.deadlineAt).getTime() - (Date.now() + offset);
      setRemaining(left);
      if (left <= 0 && !finished.current && attempt.status === "IN_PROGRESS") {
        finished.current = true;
        void submit(true);
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt?.deadlineAt, offset, attempt?.status]);

  // Fullscreen + tab integrity indicators
  React.useEffect(() => {
    const onFullscreen = () => {
      const active = !!document.fullscreenElement;
      if (wasFullscreen.current && !active && !unlocked) {
        logEvent("FULLSCREEN_EXIT");
        setLockPrompt(true);
      } else if (active) logEvent("FULLSCREEN_ENTER");
      wasFullscreen.current = active;
    };
    const onVisibility = () => {
      if (document.hidden) logEvent("TAB_BLUR");
      else logEvent("TAB_FOCUS");
    };
    document.addEventListener("fullscreenchange", onFullscreen);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("fullscreenchange", onFullscreen);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [logEvent, unlocked]);

  // Network events: log, refresh session, then sync
  React.useEffect(() => {
    const offline = () => { logEvent("DISCONNECT", { at: new Date().toISOString() }); setSaveState("offline"); };
    const online = async () => {
      logEvent("RECONNECT", { at: new Date().toISOString() });
      await api("/api/me").catch(() => undefined);
      await syncNow();
    };
    window.addEventListener("offline", offline);
    window.addEventListener("online", online);
    return () => {
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", online);
    };
  }, [logEvent, syncNow]);

  const changeAnswer = (patch: Partial<AnswerState>) => {
    const q = questions[current];
    if (!q) return;
    const prev = answers[q.id] ?? {
      questionId: q.id,
      selected: [],
      text: "",
      marked: false,
      clientSeq: 0,
      savedAt: new Date().toISOString(),
    };
    const next: AnswerState = {
      ...prev,
      ...patch,
      questionId: q.id,
      clientSeq: prev.clientSeq + 1,
      savedAt: new Date().toISOString(),
    };
    setAnswers((a) => ({ ...a, [q.id]: next }));
    setSaveState("saving");
    void queueAnswer(next as QueuedAnswer);
    setQueued((n) => n + 1);
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => void syncNow(), 700);
  };

  const saveScratch = (next: { content: string; strokes: unknown[] }) => {
    setScratch(next);
    void saveOfflineScratch(attemptId, next.content, next.strokes);
    if (scratchTimer.current) window.clearTimeout(scratchTimer.current);
    scratchTimer.current = window.setTimeout(() => {
      void post(`/api/attempts/${attemptId}/scratchpad`, next).catch(() => undefined);
    }, 900);
  };

  const submit = async (auto = false) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await syncNow();
      const result = await post<{ status: string; score: number }>(`/api/attempts/${attemptId}/submit`);
      toast.success(auto ? "Time elapsed — your answers were submitted" : "Exam submitted");
      router.replace(`/candidate/results`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Submission failed");
      finished.current = false;
    } finally {
      setSubmitting(false);
      setSubmitOpen(false);
    }
  };

  const requestFullscreen = async () => {
    setLockPrompt(false);
    try {
      await document.documentElement.requestFullscreen();
    } catch {
      toast.info("Fullscreen is unavailable in this browser. Indicators will still be logged.");
    }
  };

  if (loading) return <div className="grid min-h-screen place-items-center text-sm text-ink-muted">Preparing your paper…</div>;
  if (!attempt) return <div className="grid min-h-screen place-items-center text-sm text-red-600">Attempt unavailable.</div>;

  const q = questions[current];
  const answer = q ? answers[q.id] : undefined;
  const answeredCount = questions.filter((item) => {
    const a = answers[item.id];
    return a && (a.selected.length > 0 || a.text.trim().length > 0);
  }).length;
  const markedCount = questions.filter((item) => answers[item.id]?.marked).length;
  const urgent = remaining < 5 * 60_000;
  const palette = (
    <div className={cn("scroll-thin overflow-y-auto", user?.prefs.palettePosition === "right" ? "order-2" : "order-1")}>
      <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-muted">Question palette</p>
      <div className="grid grid-cols-5 gap-2">
        {questions.map((item, i) => {
          const a = answers[item.id];
          const isAnswered = a && (a.selected.length > 0 || a.text.trim().length > 0);
          return (
            <button
              key={item.id}
              onClick={() => setCurrent(i)}
              className={cn(
                "relative h-10 rounded-lg border text-sm font-semibold transition-all duration-150 active:scale-95",
                current === i ? "border-ink bg-ink text-white shadow-sm" : isAnswered ? "border-teal bg-teal/10 text-teal" : "border-paper-line bg-white text-ink-soft hover:border-teal/50",
              )}
            >
              {i + 1}
              {a?.marked && <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-white bg-saffron" />}
            </button>
          );
        })}
      </div>
      <div className="mt-4 space-y-1.5 text-[11px] text-ink-muted">
        <p className="flex items-center gap-2"><span className="h-3 w-3 rounded bg-teal/20" /> Answered</p>
        <p className="flex items-center gap-2"><span className="h-3 w-3 rounded bg-white ring-1 ring-paper-line" /> Unanswered</p>
        <p className="flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-saffron" /> Marked for review</p>
      </div>
    </div>
  );

  return (
    <main
      className="min-h-screen bg-paper"
      onPasteCapture={(e) => {
        const target = e.target as HTMLElement;
        if (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable) {
          logEvent("PASTE", { length: e.clipboardData.getData("text").length });
        }
      }}
    >
      <header className="no-print sticky top-0 z-30 border-b border-paper-line bg-paper-card/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">Secure Exam Workspace</p>
            <p className="text-[11px] text-ink-muted">{answeredCount}/{questions.length} answered · {markedCount} marked</p>
          </div>
          <div className={cn("ml-auto flex items-center gap-2 rounded-xl px-3 py-1.5 font-mono text-lg font-bold transition-colors duration-500", urgent ? "bg-red-100 text-red-700" : "bg-ink text-white")}>
            <span className="text-[10px] font-sans font-normal uppercase tracking-widest opacity-70">Time</span>
            {formatTime(remaining)}
          </div>
          <div className="flex items-center gap-2 text-xs">
            <Crossfade
              id={network.state === "offline" || saveState === "offline" ? "offline" : saveState}
              duration={0.14}
            >
              {network.state === "offline" || saveState === "offline" ? (
                <Badge tone="red"><CloudOff size={12} /> Offline {queued > 0 && `· ${queued} queued`}</Badge>
              ) : saveState === "saving" ? (
                <Badge tone="amber">Saving…</Badge>
              ) : (
                <Badge tone="green"><Wifi size={12} /> Saved</Badge>
              )}
            </Crossfade>
          </div>
          <Button size="sm" variant="outline" onClick={() => void requestFullscreen()}><Expand size={14} /> Fullscreen</Button>
          <Button size="sm" variant="ghost" onClick={() => setUnlockOpen(true)}><KeyRound size={14} /> Unlock</Button>
          <Button size="sm" variant="teal" onClick={() => setSubmitOpen(true)}><Send size={14} /> Submit</Button>
        </div>
      </header>

      <AnimatePresence>
        {!unlocked && lockPrompt && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: EASE_OUT }}
            className="no-print fixed inset-0 z-40 grid place-items-center bg-ink/60 p-6 text-white backdrop-blur"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 4 }}
              transition={{ duration: 0.22, ease: EASE_OUT }}
            >
              <Card className="max-w-md p-7 text-center text-ink">
                <AlertTriangle className="mx-auto mb-3 text-saffron" size={30} />
                <h2 className="font-serif text-xl font-bold">You left fullscreen</h2>
                <p className="mt-2 text-sm text-ink-muted">This is logged as an indicator, not proof. Re-enter fullscreen to continue. Your timer is still running.</p>
                <Button className="mt-4" variant="teal" onClick={() => void requestFullscreen()}><Maximize2 size={15} /> Re-enter fullscreen</Button>
              </Card>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mx-auto grid max-w-7xl gap-6 p-4 lg:grid-cols-[260px_1fr] lg:p-6">
        <Card className="no-print hidden h-fit p-4 lg:block">{palette}</Card>

        <div className="space-y-4">
          <Card className="p-5">
            <Crossfade id={q?.id ?? current} duration={0.14}>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-ink-muted">
                  <Badge tone="blue">Question {current + 1} of {questions.length}</Badge>
                  <span>{q?.marks} marks</span>
                  {q?.negativeMarking ? <span className="text-red-600">−{q.negativeMarking} for wrong answer</span> : null}
                </div>
                <Button size="sm" variant={answer?.marked ? "saffron" : "ghost"} onClick={() => changeAnswer({ marked: !answer?.marked })}>
                  <Flag size={14} /> {answer?.marked ? "Marked" : "Mark for review"}
                </Button>
              </div>
              <p className="font-serif text-lg leading-relaxed">{q?.text}</p>
              <div className="mt-5 space-y-2">
                {q?.type === "WRITTEN" ? (
                  <Textarea rows={10} value={answer?.text ?? ""} onChange={(e) => changeAnswer({ text: e.target.value })} placeholder="Write your answer here…" />
                ) : (
                  q?.options.map((option) => {
                    const selected = answer?.selected.includes(option.id) ?? false;
                    return (
                      <label
                        key={option.id}
                        className={cn("flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-all duration-150 active:scale-[0.995]", selected ? "border-teal bg-teal/5 shadow-sm" : "border-paper-line hover:border-teal/40")}
                      >
                        <input
                          type={q.type === "MULTI" ? "checkbox" : "radio"}
                          name={`q-${q.id}`}
                          className="mt-1"
                          checked={selected}
                          onChange={() => {
                            const next = q.type === "MULTI"
                              ? selected ? answer!.selected.filter((s) => s !== option.id) : [...(answer?.selected ?? []), option.id]
                              : [option.id];
                            changeAnswer({ selected: next });
                          }}
                        />
                        <span className="text-sm">{option.text}</span>
                      </label>
                    );
                  })
                )}
              </div>
            </Crossfade>
            <div className="mt-6 flex items-center justify-between border-t border-paper-line pt-4">
              <Button size="sm" variant="outline" disabled={current === 0} onClick={() => setCurrent((c) => c - 1)}><ChevronLeft size={15} /> Previous</Button>
              <Button size="sm" variant="outline" disabled={current === questions.length - 1} onClick={() => setCurrent((c) => c + 1)}>Next <ChevronRight size={15} /></Button>
            </div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-semibold"><PenLine size={16} className="text-teal" /> Scratchpad</div>
              <div className="flex gap-2">
                <Button size="sm" variant={scratchTab === "text" ? "teal" : "ghost"} onClick={() => { setScratchTab("text"); setScratchOpen(true); }}>Text</Button>
                <Button size="sm" variant={scratchTab === "draw" ? "teal" : "ghost"} onClick={() => { setScratchTab("draw"); setScratchOpen(true); }}>Draw</Button>
              </div>
            </div>
            {scratchOpen && (
              <div className="mt-3">
                {scratchTab === "text" ? (
                  <Textarea rows={5} value={scratch.content} onChange={(e) => saveScratch({ ...scratch, content: e.target.value })} placeholder="Rough work, formulas, reminders…" />
                ) : (
                  <DrawingPad strokes={scratch.strokes} onChange={(strokes) => saveScratch({ ...scratch, strokes })} />
                )}
                <p className="mt-2 text-[11px] text-ink-muted">Saved locally and to the server. Not graded.</p>
              </div>
            )}
          </Card>

          <div className="no-print flex items-center gap-2 rounded-xl bg-teal/5 p-3 text-xs text-teal">
            <ShieldCheck size={15} /> Indicators, not proof · No camera or screen recording · Server clock only
          </div>
        </div>
      </div>

      <Modal open={submitOpen} onClose={() => setSubmitOpen(false)} title="Submit your exam?">
        <p className="text-sm text-ink-soft">You have answered {answeredCount} of {questions.length} questions and marked {markedCount} for review. You cannot change answers after submitting.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setSubmitOpen(false)}>Keep working</Button>
          <Button variant="teal" loading={submitting} onClick={() => void submit()}>Submit now</Button>
        </div>
      </Modal>

      <Modal open={unlockOpen} onClose={() => setUnlockOpen(false)} title="Emergency unlock">
        <p className="mb-3 text-sm text-ink-soft">Enter the one-time code issued by your examiner. The timer will keep running. Every use is logged with your identity.</p>
        <input
          className="field text-center font-mono text-2xl tracking-[0.4em]"
          maxLength={6}
          value={unlockCode}
          onChange={(e) => setUnlockCode(e.target.value.replace(/\D/g, ""))}
          placeholder="000000"
        />
        <Button className="mt-4 w-full" variant="teal" onClick={async () => {
          try {
            await post(`/api/attempts/${attemptId}/unlock`, { code: unlockCode });
            setUnlocked(true); setLockPrompt(false); setUnlockOpen(false);
            toast.success("Unlocked — timer unchanged");
          } catch (error) { toast.error(error instanceof Error ? error.message : "Invalid code"); }
        }}>Unlock</Button>
      </Modal>
    </main>
  );
}

function DrawingPad({ strokes, onChange }: { strokes: unknown[]; onChange: (s: unknown[]) => void }) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const drawing = React.useRef(false);
  const current = React.useRef<Array<[number, number]>>([]);
  const [lines, setLines] = React.useState<Array<Array<[number, number]>>>(() => strokes as Array<Array<[number, number]>>);
  const [preview, setPreview] = React.useState<Array<[number, number]>>([]);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "#14213d";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    for (const line of [...lines, preview]) {
      if (line.length < 2) continue;
      ctx.beginPath();
      line.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.stroke();
    }
  }, [lines, preview]);

  const pos = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const rect = e.currentTarget.getBoundingClientRect();
    return [((e.clientX - rect.left) / rect.width) * e.currentTarget.width, ((e.clientY - rect.top) / rect.height) * e.currentTarget.height];
  };

  return (
    <div>
      <canvas
        ref={canvasRef}
        width={900}
        height={260}
        className="h-52 w-full touch-none rounded-xl border border-paper-line bg-white"
        onPointerDown={(e) => { drawing.current = true; current.current = [pos(e)]; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { if (!drawing.current) return; current.current.push(pos(e)); setPreview([...current.current]); }}
        onPointerUp={() => {
          drawing.current = false;
          const next = [...lines, current.current];
          setLines(next);
          setPreview([]);
          onChange(next);
        }}
      />
      <Button size="sm" variant="ghost" className="mt-2" onClick={() => { setLines([]); setPreview([]); onChange([]); }}>Clear</Button>
    </div>
  );
}
