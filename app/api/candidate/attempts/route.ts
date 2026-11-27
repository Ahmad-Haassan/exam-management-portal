import { requireUser } from "@/lib/server/auth";
import { readDB } from "@/lib/server/db";
import { toExamSummary } from "@/lib/server/serializers";
import { ok } from "@/lib/server/utils";

export async function GET() {
  const user = await requireUser();
  const db = await readDB();
  const attempts = db.attempts
    .filter((a) => a.candidateId === user.id && !a.isSandbox && a.status !== "IN_PROGRESS")
    .sort((a, b) => (b.submittedAt ?? b.startedAt).localeCompare(a.submittedAt ?? a.startedAt))
    .map((a) => {
      const exam = db.exams.find((e) => e.id === a.examId);
      return {
        id: a.id,
        examId: a.examId,
        exam: exam ? toExamSummary(db, exam) : null,
        status: a.status,
        score: exam?.resultsPublished ? a.score : undefined,
        totalMarks: a.paperSnapshot.reduce((sum, q) => sum + q.marks, 0),
        submittedAt: a.submittedAt ?? a.startedAt,
        verifyCode: a.verifyCode,
      };
    });
  return ok({ attempts });
}
