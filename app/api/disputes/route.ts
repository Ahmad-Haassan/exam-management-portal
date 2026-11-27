import { disputeSchema } from "@/lib/shared/schemas";
import { requireUser } from "@/lib/server/auth";
import { writeDB } from "@/lib/server/db";
import { parseBody } from "@/lib/server/http";
import { ApiError, ok, uid } from "@/lib/server/utils";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const user = await requireUser();
  const db = await writeDB((d) => d);
  const url = new URL(req.url);
  const disputes =
    url.searchParams.get("scope") === "all" && user.role !== "CANDIDATE"
      ? db.disputes
      : db.disputes.filter((d) => d.candidateId === user.id);
  return ok({ disputes });
}

export async function POST(req: Request) {
  const user = await requireUser();
  const input = await parseBody(req, disputeSchema);
  const dispute = await writeDB(async (db) => {
    const attempts = db.attempts.filter(
      (a) => a.candidateId === user.id && !a.isSandbox && a.status !== "IN_PROGRESS",
    );
    const attempt = input.questionId
      ? attempts.find((a) => a.paperSnapshot.some((q) => q.questionId === input.questionId))
      : attempts.at(-1);
    if (!attempt) throw new ApiError(404, "No eligible result found for this dispute");
    if (db.disputes.some((d) => d.attemptId === attempt.id && d.questionId === input.questionId && d.status === "OPEN")) {
      throw new ApiError(409, "An open dispute already exists for this question");
    }
    const created = {
      id: uid("disp"),
      attemptId: attempt.id,
      examId: attempt.examId,
      candidateId: user.id,
      questionId: input.questionId,
      type: input.type,
      reason: input.reason,
      status: "OPEN" as const,
      resolution: "",
      createdAt: new Date().toISOString(),
      scoreBefore: attempt.score,
    };
    db.disputes.push(created);
    return created;
  });
  return ok({ dispute }, 201);
}
