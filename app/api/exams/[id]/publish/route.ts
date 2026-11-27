import { requireRole } from "@/lib/server/auth";
import { writeDB } from "@/lib/server/db";
import { routeParams } from "@/lib/server/http";
import { ApiError, ok, pushAudit } from "@/lib/server/utils";

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireRole("EXAMINER");
  const { id } = await routeParams(ctx.params);
  const exam = await writeDB(async (db) => {
    const exam = db.exams.find((e) => e.id === id);
    if (!exam) throw new ApiError(404, "Exam not found");
    if (exam.ownerId !== user.id && user.role !== "ADMIN") throw new ApiError(403, "Not your exam");
    if (!db.examQuestions.some((eq) => eq.examId === id)) {
      throw new ApiError(400, "Attach at least one question before publishing");
    }
    exam.isPublished = true;
    pushAudit(db, user.id, "PUBLISH_EXAM", "Exam", id, { isPublished: false }, { isPublished: true });
    return exam;
  });
  return ok({ exam });
}
