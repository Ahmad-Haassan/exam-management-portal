import { requireRole } from "@/lib/server/auth";
import { readDB } from "@/lib/server/db";
import { routeParams } from "@/lib/server/http";
import { fairnessReport } from "@/lib/server/randomization";
import { ok } from "@/lib/server/utils";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  await requireRole("EXAMINER");
  const { id } = await routeParams(ctx.params);
  const db = await readDB();
  const exam = db.exams.find((e) => e.id === id);
  if (!exam) throw new Error("Exam not found");
  const attached = new Set(db.examQuestions.filter((eq) => eq.examId === id).map((eq) => eq.questionId));
  const pool = db.questions.filter((q) => q.ownerId === exam.ownerId && (attached.size === 0 || attached.has(q.id)));
  const marks = new Map(db.examQuestions.filter((eq) => eq.examId === id).map((eq) => [eq.questionId, eq.marks]));
  return ok({ report: fairnessReport(exam, pool, marks) });
}
