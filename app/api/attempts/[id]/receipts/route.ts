import { requireUser } from "@/lib/server/auth";
import { readDB } from "@/lib/server/db";
import { routeParams } from "@/lib/server/http";
import { ApiError, ok } from "@/lib/server/utils";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await routeParams(ctx.params);
  const db = await readDB();
  const attempt = db.attempts.find((a) => a.id === id);
  if (!attempt || attempt.candidateId !== user.id) throw new ApiError(403, "Not your attempt");
  return ok({
    receipts: db.receipts
      .filter((r) => r.attemptId === id)
      .sort((a, b) => a.clientSeq - b.clientSeq),
  });
}
