import SeedRandom from "seedrandom";
import type { BlueprintQuota, Exam, FairnessReport, Question, SnapshotQuestion } from "@/lib/shared/types";
import { numericScore, sha256 } from "./utils";

type RNG = () => number;
const difficultyKey: Record<number, keyof BlueprintQuota> = { 1: "easy", 2: "medium", 3: "hard" };

export function seededShuffle<T>(items: T[], rng: RNG) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

function difficultyWeight(question: SnapshotQuestion) {
  return question.difficulty * Math.max(question.marks, 1);
}

export function balanceScore(paper: SnapshotQuestion[]) {
  if (!paper.length) return 0;
  return numericScore(paper.reduce((sum, q) => sum + difficultyWeight(q), 0) / paper.length);
}

export function buildPaper(
  exam: Exam,
  pool: Question[],
  examQuestionMap: Map<string, number>,
  seed: string,
): SnapshotQuestion[] {
  const rng = SeedRandom(seed);
  const selected: Question[] = [];

  for (const [categoryId, quota] of Object.entries(exam.blueprint)) {
    const inCategory = pool.filter((q) => q.categoryId === categoryId);
    for (const [level, count] of Object.entries(quota) as Array<[keyof BlueprintQuota, number]>) {
      const target = Number(Object.values(difficultyKey).indexOf(level) + 1);
      const candidates = seededShuffle(
        inCategory.filter((q) => q.difficulty === target),
        rng,
      );
      selected.push(...candidates.slice(0, count));
    }
  }

  if (selected.length === 0) {
    selected.push(...seededShuffle(pool, rng).slice(0, Math.min(pool.length, 10)));
  }

  const unique = [...new Map(selected.map((q) => [q.id, q])).values()];
  const ordered = exam.shuffleQuestions ? seededShuffle(unique, rng) : unique;
  return ordered.map((q, order) => ({
    questionId: q.id,
    text: q.text,
    type: q.type,
    difficulty: q.difficulty,
    marks: examQuestionMap.get(q.id) ?? q.marks,
    negativeMarking: q.negativeMarking,
    explanation: q.explanation,
    categoryId: q.categoryId,
    options: exam.shuffleOptions ? seededShuffle(q.options, rng).map((o) => ({ ...o })) : q.options.map((o) => ({ ...o })),
    order,
  }));
}

export function generateBalancedPaper(
  exam: Exam,
  pool: Question[],
  examQuestionMap: Map<string, number>,
  seed: string,
) {
  const samples = Array.from({ length: 24 }, (_, i) =>
    buildPaper(exam, pool, examQuestionMap, `${seed}#${i}`),
  );
  const mean = samples.reduce((s, p) => s + balanceScore(p), 0) / samples.length;
  const tolerance = Math.max(0.12, mean * 0.08);
  let best = samples[0]!;
  let bestScore = balanceScore(best);
  for (const paper of samples) {
    const score = balanceScore(paper);
    if (Math.abs(score - mean) < Math.abs(bestScore - mean)) {
      best = paper;
      bestScore = score;
    }
    if (Math.abs(score - mean) <= tolerance) break;
  }
  return { paper: best, balance: bestScore, mean, tolerance };
}

export function fairnessReport(
  exam: Exam,
  pool: Question[],
  examQuestionMap: Map<string, number>,
  samples = 40,
): FairnessReport {
  const scores = Array.from({ length: samples }, (_, i) =>
    balanceScore(buildPaper(exam, pool, examQuestionMap, `${exam.seed}#fair#${i}`)),
  );
  const min = Math.min(...scores);
  const max = Math.max(...scores);
  const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
  const tolerance = Math.max(0.12, mean * 0.08);
  return {
    papers: samples,
    min: numericScore(min),
    max: numericScore(max),
    mean: numericScore(mean),
    spread: numericScore(max - min),
    withinTolerance: scores.filter((s) => Math.abs(s - mean) <= tolerance).length,
  };
}

export function makeSeedString(examId: string, candidateId: string, startedAt: string) {
  return sha256(`${examId}|${candidateId}|${startedAt}|${process.env.SESSION_SECRET ?? "mock"}`);
}
