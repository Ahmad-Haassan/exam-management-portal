import { verifyAttemptChain } from "@/lib/server/chain";
import { readDB } from "@/lib/server/db";
import { routeParams } from "@/lib/server/http";
import { ApiError, maskName, ok } from "@/lib/server/utils";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await routeParams(ctx.params);
  const db = await readDB();
  const attempt = db.attempts.find((a) => a.verifyCode === code);
  if (!attempt) throw new ApiError(404, "Verification code not found");
  const exam = db.exams.find((e) => e.id === attempt.examId);
  const user = db.users.find((u) => u.id === attempt.candidateId);
  const verification = verifyAttemptChain(db, attempt.id);
  const pct = exam ? (attempt.score / Math.max(exam.totalMarks, 1)) * 100 : 0;
  const band = pct >= (exam?.passPercent ?? 40) ? "Pass" : pct >= 25 ? "Below pass" : "Needs improvement";
  return ok({
    examTitle: exam?.title ?? "Exam",
    candidate: maskName(user?.name ?? "Candidate"),
    band,
    issuedAt: attempt.submittedAt ?? attempt.startedAt,
    valid: verification?.valid ?? false,
    recordCount: verification?.records.length ?? 0,
  });
}
