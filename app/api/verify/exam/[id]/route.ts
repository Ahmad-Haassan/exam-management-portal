import { verifyAttemptChain } from "@/lib/server/chain";
import { readDB } from "@/lib/server/db";
import { routeParams } from "@/lib/server/http";
import { ApiError, ok } from "@/lib/server/utils";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await routeParams(ctx.params);
  const db = await readDB();
  const exam = db.exams.find((e) => e.id === id);
  if (!exam) throw new ApiError(404, "Exam not found");
  const attempts = db.attempts.filter((a) => a.examId === id && !a.isSandbox);
  const chains = attempts.map((a) => verifyAttemptChain(db, a.id));
  const valid = chains.every((c) => c?.valid);
  return ok({
    examId: id,
    title: exam.title,
    seedCommitment: exam.seedCommitment,
    seedRevealed: exam.seedRevealed,
    seed: exam.seedRevealed ? exam.seed : undefined,
    attempts: attempts.length,
    valid,
    brokenAttempts: chains.filter((c) => c && !c.valid).map((c) => c!.attemptId),
    receipts: db.receipts.filter((r) => attempts.some((a) => a.id === r.attemptId)).length,
  });
}
