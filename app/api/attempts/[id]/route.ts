import { requireUser } from "@/lib/server/auth";
import { readDB } from "@/lib/server/db";
import { routeParams } from "@/lib/server/http";
import { stripKeys } from "@/lib/server/serializers";
import { ApiError, ok } from "@/lib/server/utils";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await routeParams(ctx.params);
  const db = await readDB();
  const attempt = db.attempts.find((a) => a.id === id);
  if (!attempt) throw new ApiError(404, "Attempt not found");
  const exam = db.exams.find((e) => e.id === attempt.examId);
  const isOwner = attempt.candidateId === user.id;
  const isExaminer = exam && (exam.ownerId === user.id || user.role === "ADMIN");
  if (!isOwner && !isExaminer) throw new ApiError(403, "Not your attempt");

  const answers = db.answers.filter((a) => a.attemptId === id);
  const revealScore = isExaminer || (attempt.status === "GRADED" && exam?.resultsPublished);
  return ok({
    attempt: {
      id: attempt.id,
      examId: attempt.examId,
      status: attempt.status,
      startedAt: attempt.startedAt,
      deadlineAt: attempt.deadlineAt,
      submittedAt: attempt.submittedAt,
      verifyCode: attempt.verifyCode,
      score: revealScore ? attempt.score : undefined,
      totalMarks: attempt.paperSnapshot.reduce((s, q) => s + q.marks, 0),
      isSandbox: attempt.isSandbox,
      tabBlurs: attempt.tabBlurs,
      fullscreenExits: attempt.fullscreenExits,
      pasteCount: attempt.pasteCount,
    },
    questions: stripKeys(attempt.paperSnapshot),
    answers: isExaminer
      ? answers
      : answers.map((a) => ({ ...a, awarded: undefined, feedback: undefined })),
    events: isExaminer ? db.events.filter((e) => e.attemptId === id) : [],
  });
}
