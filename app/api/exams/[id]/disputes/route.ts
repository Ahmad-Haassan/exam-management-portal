import { requireRole } from "@/lib/server/auth";
import { readDB } from "@/lib/server/db";
import { routeParams } from "@/lib/server/http";
import { ok } from "@/lib/server/utils";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  await requireRole("EXAMINER");
  const { id } = await routeParams(ctx.params);
  const db = await readDB();
  const users = new Map(db.users.map((u) => [u.id, u]));
  const disputes = db.disputes
    .filter((d) => d.examId === id)
    .map((d) => ({ ...d, candidate: users.get(d.candidateId)?.name ?? d.candidateId }));
  return ok({ disputes });
}
