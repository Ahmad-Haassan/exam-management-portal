import { eventSchema } from "@/lib/shared/schemas";
import { requireUser } from "@/lib/server/auth";
import { appendChain } from "@/lib/server/chain";
import { writeDB } from "@/lib/server/db";
import { parseBody, routeParams } from "@/lib/server/http";
import type { ChainEvent } from "@/lib/shared/types";
import { ApiError, ok, uid } from "@/lib/server/utils";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await routeParams(ctx.params);
  const input = await parseBody(req, eventSchema);
  const result = await writeDB(async (db) => {
    const attempt = db.attempts.find((a) => a.id === id);
    if (!attempt) throw new ApiError(404, "Attempt not found");
    if (attempt.candidateId !== user.id) throw new ApiError(403, "Not your attempt");
    const chained = appendChain(db, id, "EVENT", { type: input.type, meta: input.meta });
    const event: ChainEvent = {
      id: uid("evt"),
      attemptId: id,
      type: input.type,
      meta: input.meta,
      at: chained.at,
      seq: chained.seq,
      prevHash: chained.prevHash,
      hash: chained.hash,
    };
    db.events.push(event);
    if (input.type === "TAB_BLUR") attempt.tabBlurs++;
    if (input.type === "FULLSCREEN_EXIT") attempt.fullscreenExits++;
    if (input.type === "PASTE") attempt.pasteCount++;
    return { event: { id: event.id, type: event.type, at: event.at } };
  });
  return ok(result, 201);
}
