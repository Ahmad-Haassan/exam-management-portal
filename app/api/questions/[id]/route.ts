import { questionSchema } from "@/lib/shared/schemas";
import { requireRole } from "@/lib/server/auth";
import { writeDB } from "@/lib/server/db";
import { parseBody, routeParams } from "@/lib/server/http";
import { ApiError, ok, pushAudit } from "@/lib/server/utils";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  await requireRole("EXAMINER");
  const { id } = await routeParams(ctx.params);
  const db = await writeDB((d) => d);
  const question = db.questions.find((q) => q.id === id);
  if (!question) throw new ApiError(404, "Question not found");
  return ok({ question });
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireRole("EXAMINER");
  const { id } = await routeParams(ctx.params);
  const input = await parseBody(req, questionSchema.partial());
  const updated = await writeDB(async (db) => {
    const question = db.questions.find((q) => q.id === id);
    if (!question) throw new ApiError(404, "Question not found");
    if (question.ownerId !== user.id && user.role !== "ADMIN") throw new ApiError(403, "Not your question");
    const before = { ...question };
    Object.assign(question, input);
    pushAudit(db, user.id, "UPDATE_QUESTION", "Question", id, before.text, question.text);
    return question;
  });
  return ok({ question: updated });
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireRole("EXAMINER");
  const { id } = await routeParams(ctx.params);
  await writeDB(async (db) => {
    const question = db.questions.find((q) => q.id === id);
    if (!question) throw new ApiError(404, "Question not found");
    if (question.ownerId !== user.id && user.role !== "ADMIN") throw new ApiError(403, "Not your question");
    db.questions = db.questions.filter((q) => q.id !== id);
    db.examQuestions = db.examQuestions.filter((eq) => eq.questionId !== id);
    pushAudit(db, user.id, "DELETE_QUESTION", "Question", id, question.text, undefined);
  });
  return ok({ ok: true });
}
