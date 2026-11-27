import { requireUser } from "@/lib/server/auth";
import { attemptResponse, startAttemptInDb } from "@/lib/server/attempts";
import { writeDB } from "@/lib/server/db";
import { routeParams } from "@/lib/server/http";
import { pushAudit, ApiError, ok } from "@/lib/server/utils";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await routeParams(ctx.params);
  const db = await writeDB((d) => d);
  const attempt = db.attempts.find(
    (a) => a.examId === id && a.candidateId === user.id && !a.isSandbox,
  );
  return ok({ attempt: attempt ? attemptResponse(db, attempt) : null });
}

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  if (user.role !== "CANDIDATE") throw new ApiError(403, "Only candidates can start attempts");
  const { id } = await routeParams(ctx.params);
  const response = await writeDB(async (db) => {
    const exam = db.exams.find((e) => e.id === id);
    if (!exam) throw new ApiError(404, "Exam not found");
    const enrolled = db.enrollments.find(
      (e) => e.examId === id && e.candidateId === user.id && e.status === "ENROLLED",
    );
    if (!enrolled) throw new ApiError(403, "You are not enrolled in this exam");
    const result = startAttemptInDb(db, exam, user.id, false);
    if (result.created) {
      pushAudit(db, user.id, "START_ATTEMPT", "Attempt", result.attempt.id, undefined, {
        examId: id,
        deadlineAt: result.attempt.deadlineAt,
      });
    }
    return attemptResponse(db, result.attempt);
  });
  return ok(response, 201);
}
