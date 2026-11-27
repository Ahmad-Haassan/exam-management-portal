import { requireRole } from "@/lib/server/auth";
import { writeDB } from "@/lib/server/db";
import { routeParams } from "@/lib/server/http";
import { ApiError, examStatus, ok, pushAudit } from "@/lib/server/utils";

export const dynamic = "force-dynamic";

/**
 * Publishes the previously committed randomization seed for audit.
 * Only allowed after the exam window closes and no attempt is still active.
 */
export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireRole("EXAMINER");
  const { id } = await routeParams(ctx.params);
  const result = await writeDB(async (db) => {
    const exam = db.exams.find((e) => e.id === id);
    if (!exam) throw new ApiError(404, "Exam not found");
    if (exam.ownerId !== user.id && user.role !== "ADMIN") throw new ApiError(403, "Not your exam");
    if (examStatus(exam) !== "COMPLETED") {
      throw new ApiError(400, "The seed can only be revealed after the exam ends");
    }
    if (db.attempts.some((a) => a.examId === id && !a.isSandbox && a.status === "IN_PROGRESS")) {
      throw new ApiError(400, "All attempts must finish before the seed is revealed");
    }
    if (!exam.seedRevealed) {
      exam.seedRevealed = true;
      pushAudit(db, user.id, "REVEAL_SEED", "Exam", id, false, true);
    }
    return { seedRevealed: exam.seedRevealed, seed: exam.seed, seedCommitment: exam.seedCommitment };
  });
  return ok(result);
}
