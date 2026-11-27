import { requireRole } from "@/lib/server/auth";
import { attemptResponse, startAttemptInDb } from "@/lib/server/attempts";
import { writeDB } from "@/lib/server/db";
import { routeParams } from "@/lib/server/http";
import { ApiError, ok, pushAudit } from "@/lib/server/utils";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireRole("EXAMINER");
  const { id } = await routeParams(ctx.params);
  const response = await writeDB(async (db) => {
    const exam = db.exams.find((e) => e.id === id);
    if (!exam) throw new ApiError(404, "Exam not found");
    if (exam.ownerId !== user.id && user.role !== "ADMIN") throw new ApiError(403, "Not your exam");
    const result = startAttemptInDb(db, exam, user.id, true);
    pushAudit(db, user.id, "START_SANDBOX", "Attempt", result.attempt.id, undefined, { examId: id });
    return attemptResponse(db, result.attempt);
  });
  return ok(response, 201);
}
