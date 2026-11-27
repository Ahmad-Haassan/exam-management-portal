import { answerSchema, answersBatchSchema } from "@/lib/shared/schemas";
import { requireUser } from "@/lib/server/auth";
import { appendChain, signReceipt } from "@/lib/server/chain";
import { writeDB } from "@/lib/server/db";
import { parseBody, routeParams } from "@/lib/server/http";
import type { Answer, Receipt } from "@/lib/shared/types";
import { ApiError, now, ok, parseDate } from "@/lib/server/utils";

export const dynamic = "force-dynamic";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await routeParams(ctx.params);
  const raw = await req.json().catch(() => null);
  const parsed = Array.isArray((raw as { answers?: unknown })?.answers)
    ? answersBatchSchema.safeParse(raw)
    : answerSchema.safeParse(raw);
  if (!parsed.success) throw new ApiError(400, parsed.error.issues.map((i) => i.message).join("; "));
  const answers = "answers" in parsed.data ? parsed.data.answers : [parsed.data];

  const result = await writeDB(async (db) => {
    const attempt = db.attempts.find((a) => a.id === id);
    if (!attempt) throw new ApiError(404, "Attempt not found");
    if (attempt.candidateId !== user.id) throw new ApiError(403, "Not your attempt");
    if (attempt.status !== "IN_PROGRESS") throw new ApiError(400, "This attempt is no longer active");
    if (Date.now() > parseDate(attempt.deadlineAt) + (db.exams.find((e) => e.id === attempt.examId)?.graceSec ?? 30) * 1000) {
      throw new ApiError(400, "The submission deadline has passed");
    }

    const receipts: Receipt[] = [];
    for (const input of answers) {
      const question = attempt.paperSnapshot.find((q) => q.questionId === input.questionId);
      if (!question) throw new ApiError(400, `Question ${input.questionId} is not in this paper`);
      const existing = db.answers.find(
        (a) => a.attemptId === id && a.questionId === input.questionId,
      ) as (Answer & { type?: string }) | undefined;
      if (existing && existing.clientSeq >= input.clientSeq) {
        const prior = db.receipts.find(
          (r) => r.attemptId === id && r.questionId === input.questionId && r.clientSeq === input.clientSeq,
        );
        if (prior) receipts.push(prior);
        continue;
      }

      const chained = appendChain(db, id, "ANSWER", {
        questionId: input.questionId,
        selected: input.selected,
        text: input.text,
        marked: input.marked,
        clientSeq: input.clientSeq,
      });
      const base = {
        attemptId: id,
        questionId: input.questionId,
        selected: input.selected,
        text: input.text,
        marked: input.marked,
        savedAt: chained.at,
        clientSeq: input.clientSeq,
        seq: chained.seq,
        awarded: 0,
        feedback: "",
        prevHash: chained.prevHash,
        hash: chained.hash,
      };
      if (existing) Object.assign(existing, base);
      else db.answers.push(base as Answer);

      const receipt = signReceipt({
        attemptId: id,
        answerHash: chained.hash,
        clientSeq: input.clientSeq,
        questionId: input.questionId,
        serverTime: chained.at,
      });
      db.receipts.push(receipt);
      receipts.push(receipt);
    }
    return { receipts, serverTime: now(), savedCount: receipts.length };
  });
  return ok(result);
}
