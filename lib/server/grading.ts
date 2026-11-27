import type { Answer, Attempt, DB, ExamAnalytics, SnapshotQuestion } from "@/lib/shared/types";
import { clamp, numericScore } from "./utils";

export interface GradeResult {
  awarded: number;
  feedback: string;
  pendingWritten: boolean;
}

export function gradeQuestion(
  question: SnapshotQuestion,
  answer: Answer | undefined,
): GradeResult {
  const selected = answer?.selected ?? [];
  if (question.type === "WRITTEN") {
    const pending = !answer || (answer.awarded === 0 && !answer.feedback);
    return {
      awarded: numericScore(answer?.awarded ?? 0),
      feedback: answer?.feedback ?? "",
      pendingWritten: pending,
    };
  }
  if (question.type === "SINGLE") {
    const correct = question.options.filter((o) => o.isCorrect).map((o) => o.id);
    const hit = selected.length === 1 && correct.includes(selected[0]!);
    const wrong = selected.length > 0 && !hit;
    return {
      awarded: numericScore(hit ? question.marks : wrong ? -question.negativeMarking : 0),
      feedback: hit ? "Correct" : wrong ? "Incorrect" : "Not attempted",
      pendingWritten: false,
    };
  }
  const correctIds = question.options.filter((o) => o.isCorrect).map((o) => o.id);
  const total = Math.max(correctIds.length, 1);
  const right = selected.filter((s) => correctIds.includes(s)).length;
  const wrong = selected.length - right;
  const raw = question.marks * (right / total - wrong / total);
  return {
    awarded: numericScore(clamp(raw, 0, question.marks)),
    feedback: `${right}/${correctIds.length} correct selections`,
    pendingWritten: false,
  };
}

export function recomputeAttempt(db: DB, attemptId: string) {
  const attempt = db.attempts.find((a) => a.id === attemptId);
  if (!attempt) return null;
  let pending = false;
  let score = 0;
  for (const q of attempt.paperSnapshot) {
    const answer = db.answers.find((a) => a.attemptId === attemptId && a.questionId === q.questionId) as
      | (Answer & { type?: string })
      | undefined;
    const grade = gradeQuestion(q, answer);
    if (answer && answer.type !== "WRITTEN") {
      answer.awarded = grade.awarded;
      answer.feedback = grade.feedback;
    } else if (answer) {
      answer.feedback = grade.feedback;
    }
    if (grade.pendingWritten) pending = true;
    score += grade.awarded;
  }
  attempt.score = numericScore(Math.max(0, score));
  if (attempt.status === "SUBMITTED" || attempt.status === "EXPIRED" || attempt.status === "GRADED") {
    attempt.status = pending ? "SUBMITTED" : "GRADED";
  }
  return attempt;
}

export function markAmbiguous(db: DB, examId: string, questionId: string, actorId: string) {
  const attempts = db.attempts.filter(
    (a) => a.examId === examId && !a.isSandbox && (a.status === "GRADED" || a.status === "SUBMITTED"),
  );
  let changed = 0;
  for (const attempt of attempts) {
    const q = attempt.paperSnapshot.find((x) => x.questionId === questionId);
    if (!q) continue;
    let answer = db.answers.find((a) => a.attemptId === attempt.id && a.questionId === questionId);
    if (!answer) {
      answer = {
        attemptId: attempt.id,
        questionId,
        selected: [],
        text: "",
        marked: false,
        savedAt: new Date().toISOString(),
        clientSeq: 0,
        seq: 0,
        awarded: 0,
        feedback: "Ambiguous question — credit applied to all candidates",
        prevHash: "",
        hash: "",
      } as Answer & { type?: string };
      db.answers.push(answer);
    }
    (answer as Answer & { type?: string }).type = "WRITTEN";
    answer.awarded = q.marks;
    answer.feedback = "Ambiguous question — full credit applied to all candidates";
    recomputeAttempt(db, attempt.id);
    changed++;
  }
  return changed;
}

export function examAnalytics(db: DB, examId: string, includeSandbox = false): ExamAnalytics {
  const exam = db.exams.find((e) => e.id === examId);
  const attempts = db.attempts.filter(
    (a) => a.examId === examId && (includeSandbox || !a.isSandbox),
  );
  const scored = attempts.filter((a) => a.status === "GRADED" || a.status === "SUBMITTED");
  const scores = scored.map((a) => a.score);
  const average = scores.length ? scores.reduce((s, n) => s + n, 0) / scores.length : 0;
  const passMark = exam ? (exam.totalMarks * exam.passPercent) / 100 : 0;
  const bands = [0, 25, 50, 75, 100].map((pct) => ({
    band: pct === 100 ? "90–100%" : `${pct}–${pct + 25}%`,
    count: 0,
  }));
  for (const score of scores) {
    const pct = exam ? (score / exam.totalMarks) * 100 : 0;
    const idx = clamp(Math.floor(pct / 25), 0, 4);
    bands[idx]!.count++;
  }

  const questionMap = new Map<string, SnapshotQuestion>();
  for (const a of attempts) for (const q of a.paperSnapshot) questionMap.set(q.questionId, q);
  const questions = [...questionMap.values()].map((q) => {
    const relevant = attempts.filter((a) => a.paperSnapshot.some((x) => x.questionId === q.questionId));
    const answers = relevant
      .map((a) => db.answers.find((x) => x.attemptId === a.id && x.questionId === q.questionId))
      .filter(Boolean) as Answer[];
    const correct = answers.filter((ans) => ans.feedback === "Correct" || ans.awarded >= q.marks).length;
    const wrongCounts = new Map<string, number>();
    for (const ans of answers) {
      for (const s of ans.selected) {
        if (!q.options.find((o) => o.id === s)?.isCorrect) wrongCounts.set(s, (wrongCounts.get(s) ?? 0) + 1);
      }
    }
    const commonWrong = [...wrongCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "—";
    return {
      questionId: q.questionId,
      text: q.text.slice(0, 90),
      attempted: answers.length,
      correct,
      pctCorrect: answers.length ? numericScore((correct / answers.length) * 100) : 0,
      skipRate: relevant.length ? numericScore(((relevant.length - answers.length) / relevant.length) * 100) : 0,
      commonWrong,
      difficultyIndex: answers.length ? numericScore(correct / answers.length) : 0,
    };
  });

  return {
    attempts: attempts.length,
    graded: scored.length,
    average: numericScore(average),
    highest: scores.length ? numericScore(Math.max(...scores)) : 0,
    lowest: scores.length ? numericScore(Math.min(...scores)) : 0,
    passRate: scored.length
      ? numericScore((scored.filter((s) => s.score >= passMark).length / scored.length) * 100)
      : 0,
    distribution: bands,
    questions,
  };
}
