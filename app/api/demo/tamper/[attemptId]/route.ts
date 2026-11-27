import { requireRole } from "@/lib/server/auth";
import { writeDB } from "@/lib/server/db";
import { routeParams } from "@/lib/server/http";
import { ApiError, ok, pushAudit } from "@/lib/server/utils";

/** Demo-only: simulates an administrator editing a stored answer after signing. */
export async function POST(_req: Request, ctx: { params: Promise<{ attemptId: string }> }) {
  const user = await requireRole("EXAMINER");
  const { attemptId } = await routeParams(ctx.params);
  const result = await writeDB(async (db) => {
    const answer = db.answers.find((a) => a.attemptId === attemptId);
    if (!attemptId || !answer) throw new ApiError(404, "Answer not found");
    if (!db.attempts.some((a) => a.id === attemptId)) throw new ApiError(404, "Attempt not found");
    answer.text = `${answer.text} [edited after signing]`;
    pushAudit(db, user.id, "DEMO_TAMPER", "Answer", attemptId, undefined, { questionId: answer.questionId });
    return { questionId: answer.questionId };
  });
  return ok({ tampered: true, ...result });
}
