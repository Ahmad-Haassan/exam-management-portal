import type { Attempt, DB, Exam, Question } from "@/lib/shared/types";
import { makeSeedString, generateBalancedPaper } from "./randomization";
import { stripKeys } from "./serializers";
import { ApiError, isWindowOpen, now, uid } from "./utils";

export function startAttemptInDb(db: DB, exam: Exam, candidateId: string, isSandbox: boolean) {
  if (!exam.isPublished && !isSandbox) throw new ApiError(403, "This exam is not published");
  if (!isSandbox && !isWindowOpen(exam)) throw new ApiError(403, "The exam window is closed");

  const existing = db.attempts.find(
    (a) => a.examId === exam.id && a.candidateId === candidateId && a.isSandbox === isSandbox,
  );
  if (existing) {
    if (existing.status === "IN_PROGRESS") return { attempt: existing, created: false };
    throw new ApiError(409, "You have already attempted this exam");
  }

  const startedAt = now();
  const deadlineMs = Math.min(
    new Date(startedAt).getTime() + exam.durationMin * 60_000,
    new Date(exam.endAt).getTime(),
  );
  const seed = isSandbox
    ? makeSeedString(exam.id, `sandbox-${candidateId}`, startedAt)
    : makeSeedString(exam.id, candidateId, exam.seed);
  const attached = db.examQuestions.filter((eq) => eq.examId === exam.id);
  const allowed = new Set(attached.map((eq) => eq.questionId));
  const pool: Question[] = db.questions.filter(
    (q) => q.ownerId === exam.ownerId && (allowed.size === 0 || allowed.has(q.id)),
  );
  const marksMap = new Map(attached.map((eq) => [eq.questionId, eq.marks]));
  const { paper, balance } = generateBalancedPaper(exam, pool, marksMap, seed);

  const attempt: Attempt = {
    id: uid("att"),
    examId: exam.id,
    candidateId,
    isSandbox,
    startedAt,
    deadlineAt: new Date(deadlineMs).toISOString(),
    status: "IN_PROGRESS",
    score: 0,
    balanceScore: balance,
    verifyCode: `VFY-${uid("").slice(0, 10).toUpperCase()}`,
    seed,
    paperSnapshot: paper,
    lastHash: "",
    chainSeq: 0,
    acknowledgedPolicy: false,
    fullscreenExits: 0,
    tabBlurs: 0,
    pasteCount: 0,
    resumedCount: 0,
  };
  db.attempts.push(attempt);
  return { attempt, created: true };
}

export function attemptResponse(db: DB, attempt: Attempt) {
  return {
    attemptId: attempt.id,
    examId: attempt.examId,
    deadlineAt: attempt.deadlineAt,
    startedAt: attempt.startedAt,
    now: Date.now(),
    verifyCode: attempt.verifyCode,
    questions: stripKeys(attempt.paperSnapshot),
    totalMarks: attempt.paperSnapshot.reduce((sum, q) => sum + q.marks, 0),
  };
}
