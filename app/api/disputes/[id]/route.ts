import { disputeResolveSchema } from "@/lib/shared/schemas";
import { requireRole } from "@/lib/server/auth";
import { readDB, writeDB } from "@/lib/server/db";
import { parseBody, routeParams } from "@/lib/server/http";
import { markAmbiguous, recomputeAttempt } from "@/lib/server/grading";
import { ApiError, ok, pushAudit } from "@/lib/server/utils";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  await requireRole("EXAMINER");
  const { id } = await routeParams(ctx.params);
  const db = await readDB();
  const dispute = db.disputes.find((d) => d.id === id);
  if (!dispute) throw new ApiError(404, "Dispute not found");
  const attempt = db.attempts.find((a) => a.id === dispute.attemptId);
  const question = dispute.questionId
    ? attempt?.paperSnapshot.find((q) => q.questionId === dispute.questionId)
    : undefined;
  const answer = db.answers.find(
    (a) => a.attemptId === dispute.attemptId && a.questionId === dispute.questionId,
  );
  const events = db.events
    .filter((e) => e.attemptId === dispute.attemptId)
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 30);
  return ok({ dispute, question, answer, events, attempt });
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireRole("EXAMINER");
  const input = await parseBody(req, disputeResolveSchema);
  const { id } = await routeParams(ctx.params);
  const result = await writeDB(async (db) => {
    const dispute = db.disputes.find((d) => d.id === id);
    if (!dispute) throw new ApiError(404, "Dispute not found");
    const exam = db.exams.find((e) => e.id === dispute.examId);
    if (!exam || (exam.ownerId !== user.id && user.role !== "ADMIN")) throw new ApiError(403, "Not your exam");
    const attempt = db.attempts.find((a) => a.id === dispute.attemptId);
    if (!attempt) throw new ApiError(404, "Attempt not found");
    const before = attempt.score;
    let changed = 0;
    if (input.action === "AMBIGUOUS" && dispute.questionId) {
      changed = markAmbiguous(db, dispute.examId, dispute.questionId, user.id);
    } else if (input.action === "TECHNICAL" && input.manualScore !== undefined) {
      attempt.score = input.manualScore;
    } else if (input.action === "REGRADE") {
      recomputeAttempt(db, attempt.id);
    }
    const after = db.attempts.find((a) => a.id === attempt.id)!.score;
    dispute.status =
      input.action === "REJECT"
        ? "REJECTED"
        : input.action === "AMBIGUOUS"
          ? "AMBIGUOUS"
          : input.action === "TECHNICAL"
            ? "TECHNICAL"
            : "REGRADED";
    dispute.resolution = input.resolution;
    dispute.resolverId = user.id;
    dispute.decidedAt = new Date().toISOString();
    dispute.scoreBefore = before;
    dispute.scoreAfter = after;
    pushAudit(db, user.id, `DISPUTE_${dispute.status}`, "Dispute", id, before, after);
    return { dispute, changed, scoreBefore: before, scoreAfter: after };
  });
  return ok(result);
}
