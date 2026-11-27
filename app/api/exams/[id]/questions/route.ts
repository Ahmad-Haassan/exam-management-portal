import { z } from "zod";
import { requireRole } from "@/lib/server/auth";
import { writeDB } from "@/lib/server/db";
import { parseBody, routeParams } from "@/lib/server/http";
import { ApiError, ok, pushAudit } from "@/lib/server/utils";

const schema = z.object({
  questionIds: z.array(z.string()).min(1),
  marks: z.record(z.number().min(0)).default({}),
});

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  await requireRole("EXAMINER");
  const { id } = await routeParams(ctx.params);
  const db = await writeDB((d) => d);
  return ok({
    questions: db.examQuestions
      .filter((eq) => eq.examId === id)
      .sort((a, b) => a.order - b.order)
      .map((eq) => {
        const q = db.questions.find((x) => x.id === eq.questionId);
        return q ? { ...q, examMarks: eq.marks, order: eq.order } : null;
      })
      .filter(Boolean),
  });
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireRole("EXAMINER");
  const input = await parseBody(req, schema);
  const { id } = await routeParams(ctx.params);
  await writeDB(async (db) => {
    const exam = db.exams.find((e) => e.id === id);
    if (!exam) throw new ApiError(404, "Exam not found");
    if (exam.ownerId !== user.id && user.role !== "ADMIN") throw new ApiError(403, "Not your exam");
    for (const qid of input.questionIds) {
      if (!db.questions.some((q) => q.id === qid)) throw new ApiError(400, `Question ${qid} not found`);
      if (!db.examQuestions.some((eq) => eq.examId === id && eq.questionId === qid)) {
        db.examQuestions.push({
          examId: id,
          questionId: qid,
          marks: input.marks[qid] ?? db.questions.find((q) => q.id === qid)!.marks,
          order: db.examQuestions.filter((eq) => eq.examId === id).length,
        });
      }
    }
    exam.totalMarks = db.examQuestions
      .filter((eq) => eq.examId === id)
      .reduce((sum, eq) => sum + eq.marks, 0);
    pushAudit(db, user.id, "ATTACH_QUESTIONS", "Exam", id, undefined, input.questionIds);
  });
  return ok({ ok: true });
}
