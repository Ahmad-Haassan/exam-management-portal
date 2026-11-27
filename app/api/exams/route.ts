import { examSchema } from "@/lib/shared/schemas";
import { requireRole, requireUser } from "@/lib/server/auth";
import { writeDB } from "@/lib/server/db";
import { parseBody } from "@/lib/server/http";
import { toExamSummary } from "@/lib/server/serializers";
import { ApiError, hashPassword, now, ok, pushAudit, sha256, uid } from "@/lib/server/utils";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const user = await requireUser();
  const db = await writeDB((d) => d);
  const url = new URL(req.url);
  let exams = db.exams.filter((e) => (user.role === "CANDIDATE" ? e.isPublished : user.role === "EXAMINER" ? e.ownerId === user.id : true));
  if (user.role === "CANDIDATE") {
    const enrolled = new Set(db.enrollments.filter((e) => e.candidateId === user.id).map((e) => e.examId));
    if (url.searchParams.get("scope") !== "all") exams = exams.filter((e) => enrolled.has(e.id));
  }
  return ok({ exams: exams.map((e) => toExamSummary(db, e)) });
}

export async function POST(req: Request) {
  const user = await requireRole("EXAMINER");
  const input = await parseBody(req, examSchema);
  if (new Date(input.endAt) <= new Date(input.startAt)) {
    throw new ApiError(400, "End time must be after start time");
  }
  const exam = await writeDB((db) => {
    for (const id of input.questionIds) {
      const q = db.questions.find((x) => x.id === id);
      if (!q || (q.ownerId !== user.id && user.role !== "ADMIN")) {
        throw new ApiError(400, `Question ${id} is not available`);
      }
    }
    const seed = uid("seed");
    const created = {
      id: uid("exam"),
      ownerId: user.id,
      title: input.title,
      instructions: input.instructions,
      startAt: input.startAt,
      endAt: input.endAt,
      durationMin: input.durationMin,
      totalMarks: input.questionIds.reduce(
        (sum, id) => sum + (db.questions.find((q) => q.id === id)?.marks ?? 0),
        0,
      ) || input.questionIds.length * 2,
      shuffleQuestions: input.shuffleQuestions,
      shuffleOptions: input.shuffleOptions,
      blueprint: input.blueprint,
      resultsPublished: false,
      graceSec: input.graceSec,
      isPublished: false,
      seed,
      seedCommitment: sha256(seed),
      seedRevealed: false,
      passPercent: input.passPercent,
      createdAt: now(),
    };
    db.exams.push(created);
    input.questionIds.forEach((questionId, order) => {
      db.examQuestions.push({
        examId: created.id,
        questionId,
        marks: db.questions.find((q) => q.id === questionId)?.marks ?? 2,
        order,
      });
    });
    pushAudit(db, user.id, "CREATE_EXAM", "Exam", created.id, undefined, { title: created.title });
    return created;
  });
  return ok({ exam }, 201);
}
