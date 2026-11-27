import type { DB, Exam, ExamSummary, PublicQuestion, Question, SnapshotQuestion, User } from "@/lib/shared/types";
import { examStatus } from "./utils";

export function toExamSummary(db: DB, exam: Exam): ExamSummary {
  return {
    id: exam.id,
    title: exam.title,
    startAt: exam.startAt,
    endAt: exam.endAt,
    durationMin: exam.durationMin,
    totalMarks: exam.totalMarks,
    status: examStatus(exam),
    enrolled: db.enrollments.filter((e) => e.examId === exam.id).length,
    attempts: db.attempts.filter((a) => a.examId === exam.id && !a.isSandbox).length,
    resultsPublished: exam.resultsPublished,
    isPublished: exam.isPublished,
    createdAt: exam.createdAt,
  };
}

export function stripKeys(paper: SnapshotQuestion[]) {
  return paper.map<PublicQuestion>((q) => ({
    id: q.questionId,
    categoryId: q.categoryId,
    type: q.type,
    difficulty: q.difficulty,
    text: q.text,
    marks: q.marks,
    negativeMarking: q.negativeMarking,
    options: q.options.map((o) => ({ id: o.id, text: o.text })),
    order: q.order,
  }));
}

/** Bank question shaped for candidates: options carry no isCorrect flag. */
export function stripBankQuestionKeys(q: Question & { marks?: number; order?: number }) {
  return {
    id: q.id,
    categoryId: q.categoryId,
    type: q.type,
    difficulty: q.difficulty,
    text: q.text,
    marks: q.marks,
    negativeMarking: q.negativeMarking,
    options: q.options.map((o) => ({ id: o.id, text: o.text })),
    order: q.order,
  };
}

/** Exam metadata safe to send to an enrolled candidate (seed stays hidden until reveal). */
export function publicExam(exam: Exam) {
  const { seed, ...rest } = exam;
  return { ...rest, seed: exam.seedRevealed ? seed : undefined };
}

export function publicUserList(db: DB): Array<Pick<User, "id" | "name" | "email" | "role" | "active">> {
  return db.users.map((u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, active: u.active }));
}
