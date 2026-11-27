import { z } from "zod";
import { requireRole } from "@/lib/server/auth";
import { readDB, writeDB } from "@/lib/server/db";
import { parseBody, routeParams } from "@/lib/server/http";
import { recomputeAttempt } from "@/lib/server/grading";
import { ApiError, ok, pushAudit } from "@/lib/server/utils";

const schema = z.object({
  questionId: z.string(),
  awarded: z.number().min(0),
  feedback: z.string().max(2000).default(""),
});

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  await requireRole("EXAMINER");
  const { id } = await routeParams(ctx.params);
  const db = await readDB();
  const attempt = db.attempts.find((a) => a.id === id);
  if (!attempt) throw new ApiError(404, "Attempt not found");
  const pending = attempt.paperSnapshot.filter((q) => {
    if (q.type !== "WRITTEN") return false;
    const a = db.answers.find((x) => x.attemptId === id && x.questionId === q.questionId);
    return !a || (a.awarded === 0 && !a.feedback);
  });
  return ok({
    pending,
    written: attempt.paperSnapshot.filter((q) => q.type === "WRITTEN").map((q) => ({
      ...q,
      answer: db.answers.find((a) => a.attemptId === id && a.questionId === q.questionId),
    })),
  });
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireRole("EXAMINER");
  const input = await parseBody(req, schema);
  const { id } = await routeParams(ctx.params);
  const result = await writeDB(async (db) => {
    const attempt = db.attempts.find((a) => a.id === id);
    if (!attempt) throw new ApiError(404, "Attempt not found");
    const exam = db.exams.find((e) => e.id === attempt.examId);
    if (!exam || (exam.ownerId !== user.id && user.role !== "ADMIN")) throw new ApiError(403, "Not your exam");
    const question = attempt.paperSnapshot.find((q) => q.questionId === input.questionId);
    if (!question || question.type !== "WRITTEN") throw new ApiError(400, "Not a written question");
    if (input.awarded > question.marks) throw new ApiError(400, `Maximum marks is ${question.marks}`);
    let answer = db.answers.find((a) => a.attemptId === id && a.questionId === input.questionId) as
      | (typeof db.answers)[number] & { type?: string }
      | undefined;
    if (!answer) {
      answer = {
        attemptId: id,
        questionId: input.questionId,
        selected: [],
        text: "",
        marked: false,
        savedAt: new Date().toISOString(),
        clientSeq: 0,
        seq: 0,
        awarded: 0,
        feedback: "",
        prevHash: "",
        hash: "",
      };
      db.answers.push(answer);
    }
    answer.type = "WRITTEN";
    answer.awarded = input.awarded;
    answer.feedback = input.feedback;
    const graded = recomputeAttempt(db, id)!;
    pushAudit(db, user.id, "GRADE_WRITTEN", "Attempt", id, undefined, {
      questionId: input.questionId,
      awarded: input.awarded,
    });
    return { status: graded.status, score: graded.score };
  });
  return ok(result);
}
