import { z } from "zod";
import { requireRole } from "@/lib/server/auth";
import { appendChain } from "@/lib/server/chain";
import { writeDB } from "@/lib/server/db";
import { parseBody, routeParams } from "@/lib/server/http";
import type { ChainEvent } from "@/lib/shared/types";
import { ApiError, ok, uid } from "@/lib/server/utils";

const schema = z.object({ message: z.string().min(3).max(1000) });

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireRole("EXAMINER");
  const { message } = await parseBody(req, schema);
  const { id } = await routeParams(ctx.params);
  const event = await writeDB(async (db) => {
    const attempt = db.attempts.find((a) => a.id === id);
    if (!attempt) throw new ApiError(404, "Attempt not found");
    const exam = db.exams.find((e) => e.id === attempt.examId);
    if (!exam || (exam.ownerId !== user.id && user.role !== "ADMIN")) throw new ApiError(403, "Not your exam");
    const chained = appendChain(db, id, "EVENT", {
      type: "INCIDENT",
      meta: { message, actorId: user.id },
    });
    const item: ChainEvent = {
      id: uid("evt"),
      attemptId: id,
      type: "INCIDENT",
      meta: { message, actorId: user.id },
      at: chained.at,
      seq: chained.seq,
      prevHash: chained.prevHash,
      hash: chained.hash,
    };
    db.events.push(item);
    return item;
  });
  return ok({ event }, 201);
}
