import { examSchema } from "@/lib/shared/schemas";
import { requireOwner, requireRole, requireUser } from "@/lib/server/auth";
import { readDB, writeDB } from "@/lib/server/db";
import { parseBody, routeParams } from "@/lib/server/http";
import { publicExam, stripBankQuestionKeys, stripKeys } from "@/lib/server/serializers";
import { ApiError, ok, pushAudit } from "@/lib/server/utils";

export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await routeParams(ctx.params);
  const db = await readDB();
  const exam = db.exams.find((e) => e.id === id);
  if (!exam) throw new ApiError(404, "Exam not found");
  const enrolled = db.enrollments.some((e) => e.examId === id && e.candidateId === user.id);
  if (user.role === "CANDIDATE" && (!exam.isPublished || !enrolled)) {
    throw new ApiError(403, "You are not enrolled in this exam");
  }
  if (user.role === "EXAMINER" && exam.ownerId !== user.id) throw new ApiError(403, "Not your exam");

  const attached = db.examQuestions
    .filter((eq) => eq.examId === id)
    .sort((a, b) => a.order - b.order)
    .flatMap((eq) => {
      const q = db.questions.find((x) => x.id === eq.questionId);
      return q ? [{ ...q, marks: eq.marks, order: eq.order }] : [];
    });

  const myAttempt = user.role === "CANDIDATE"
    ? db.attempts.find((a) => a.examId === id && a.candidateId === user.id && !a.isSandbox)
    : undefined;

  const isCandidate = user.role === "CANDIDATE";
  return ok({
    exam: isCandidate ? publicExam(exam) : exam,
    questions: isCandidate ? attached.map(stripBankQuestionKeys) : attached,
    publicPaper: myAttempt ? stripKeys(myAttempt.paperSnapshot) : undefined,
    announcements: db.announcements
      .filter((a) => a.examId === id)
      .sort((a, b) => b.at.localeCompare(a.at)),
    myAttempt: myAttempt
      ? {
          id: myAttempt.id,
          status: myAttempt.status,
          startedAt: myAttempt.startedAt,
          deadlineAt: myAttempt.deadlineAt,
          score: myAttempt.status === "GRADED" && exam.resultsPublished ? myAttempt.score : undefined,
        }
      : undefined,
  });
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireRole("EXAMINER");
  const { id } = await routeParams(ctx.params);
  const input = await parseBody(req, examSchema.partial());
  const updated = await writeDB(async (db) => {
    const exam = db.exams.find((e) => e.id === id);
    if (!exam) throw new ApiError(404, "Exam not found");
    await requireOwner(exam.ownerId);
    if (input.endAt && input.startAt && new Date(input.endAt) <= new Date(input.startAt)) {
      throw new ApiError(400, "End time must be after start time");
    }
    const before = { ...exam };
    Object.assign(exam, input);
    if (input.questionIds) {
      db.examQuestions = db.examQuestions.filter((eq) => eq.examId !== id);
      input.questionIds.forEach((questionId, order) => {
        db.examQuestions.push({
          examId: id,
          questionId,
          marks: db.questions.find((q) => q.id === questionId)?.marks ?? 2,
          order,
        });
      });
      exam.totalMarks = input.questionIds.reduce(
        (sum, qid) => sum + (db.questions.find((q) => q.id === qid)?.marks ?? 2),
        0,
      );
    }
    pushAudit(db, user.id, "UPDATE_EXAM", "Exam", id, before, exam);
    return exam;
  });
  return ok({ exam: updated });
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireRole("EXAMINER");
  const { id } = await routeParams(ctx.params);
  await writeDB(async (db) => {
    const exam = db.exams.find((e) => e.id === id);
    if (!exam) throw new ApiError(404, "Exam not found");
    await requireOwner(exam.ownerId);
    db.exams = db.exams.filter((e) => e.id !== id);
    db.examQuestions = db.examQuestions.filter((e) => e.examId !== id);
    db.enrollments = db.enrollments.filter((e) => e.examId !== id);
    pushAudit(db, user.id, "DELETE_EXAM", "Exam", id, exam, undefined);
  });
  return ok({ ok: true });
}
