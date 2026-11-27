import { z } from "zod";
import { requireUser } from "@/lib/server/auth";
import { appendChain } from "@/lib/server/chain";
import { writeDB } from "@/lib/server/db";
import { parseBody, routeParams } from "@/lib/server/http";
import { ApiError, ok, pushAudit, sha256, uid } from "@/lib/server/utils";

const schema = z.object({ code: z.string().length(6) });

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { code } = await parseBody(req, schema);
  const { id } = await routeParams(ctx.params);
  await writeDB(async (db) => {
    const attempt = db.attempts.find((a) => a.id === id);
    if (!attempt || attempt.candidateId !== user.id) throw new ApiError(403, "Not your attempt");
    const row = db.unlockCodes.find(
      (c) => c.attemptId === id && c.codeHash === sha256(code) && !c.usedAt,
    );
    if (!row) throw new ApiError(400, "Invalid unlock code");
    if (new Date(row.expiresAt).getTime() < Date.now()) throw new ApiError(400, "This code has expired");
    row.usedAt = new Date().toISOString();
    const chained = appendChain(db, id, "LOCK", { type: "UNLOCK", actorId: row.issuedBy });
    db.lockEvents.push({
      id: uid("lock"),
      attemptId: id,
      type: "UNLOCK",
      actorId: row.issuedBy,
      at: chained.at,
      seq: chained.seq,
      prevHash: chained.prevHash,
      hash: chained.hash,
    });
    pushAudit(db, user.id, "USE_UNLOCK_CODE", "Attempt", id, undefined, { codeHash: row.codeHash });
  });
  return ok({ unlocked: true });
}
