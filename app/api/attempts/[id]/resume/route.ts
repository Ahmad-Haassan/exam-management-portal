import { requireUser } from "@/lib/server/auth";
import { appendChain } from "@/lib/server/chain";
import { writeDB } from "@/lib/server/db";
import { routeParams } from "@/lib/server/http";
import { ApiError, ok, uid } from "@/lib/server/utils";

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await routeParams(ctx.params);
  const result = await writeDB(async (db) => {
    const attempt = db.attempts.find((a) => a.id === id);
    if (!attempt || attempt.candidateId !== user.id) throw new ApiError(403, "Not your attempt");
    if (attempt.status !== "IN_PROGRESS") throw new ApiError(400, "Attempt is no longer active");
    attempt.resumedCount++;
    const chained = appendChain(db, id, "LOCK", { type: "RESUME", actorId: user.id });
    db.lockEvents.push({
      id: uid("lock"),
      attemptId: id,
      type: "RESUME",
      actorId: user.id,
      at: chained.at,
      seq: chained.seq,
      prevHash: chained.prevHash,
      hash: chained.hash,
    });
    return { deadlineAt: attempt.deadlineAt, serverNow: Date.now(), resumedCount: attempt.resumedCount };
  });
  return ok(result);
}
