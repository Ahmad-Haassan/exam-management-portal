import { requireUser } from "@/lib/server/auth";
import { writeDB } from "@/lib/server/db";
import { routeParams } from "@/lib/server/http";
import { recomputeAttempt } from "@/lib/server/grading";
import { ApiError, ok, parseDate, pushAudit } from "@/lib/server/utils";

export const dynamic = "force-dynamic";

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await routeParams(ctx.params);
  const result = await writeDB(async (db) => {
    const attempt = db.attempts.find((a) => a.id === id);
    if (!attempt) throw new ApiError(404, "Attempt not found");
    if (attempt.candidateId !== user.id) throw new ApiError(403, "Not your attempt");
    if (attempt.status !== "IN_PROGRESS") {
      return { attemptId: id, status: attempt.status, score: attempt.score, alreadySubmitted: true };
    }
    const exam = db.exams.find((e) => e.id === attempt.examId);
    const grace = exam?.graceSec ?? 30;
    const late = Date.now() > parseDate(attempt.deadlineAt) + grace * 1000;
    attempt.submittedAt = new Date().toISOString();
    attempt.status = late ? "EXPIRED" : "SUBMITTED";
    const graded = recomputeAttempt(db, id)!;
    pushAudit(db, user.id, late ? "EXPIRE_ATTEMPT" : "SUBMIT_ATTEMPT", "Attempt", id, undefined, {
      score: graded.score,
      status: graded.status,
    });
    return { attemptId: id, status: graded.status, score: graded.score, alreadySubmitted: false };
  });
  return ok(result);
}
