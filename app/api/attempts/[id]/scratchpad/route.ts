import { scratchpadSchema } from "@/lib/shared/schemas";
import { requireUser } from "@/lib/server/auth";
import { writeDB } from "@/lib/server/db";
import { parseBody, routeParams } from "@/lib/server/http";
import { ApiError, ok } from "@/lib/server/utils";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await routeParams(ctx.params);
  const db = await writeDB((d) => d);
  const attempt = db.attempts.find((a) => a.id === id);
  if (!attempt || attempt.candidateId !== user.id) throw new ApiError(403, "Not your attempt");
  return ok({
    scratchpad: db.scratchpads.find((s) => s.attemptId === id) ?? {
      attemptId: id,
      content: "",
      strokes: [],
      updatedAt: attempt.startedAt,
    },
  });
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const input = await parseBody(req, scratchpadSchema);
  const { id } = await routeParams(ctx.params);
  await writeDB(async (db) => {
    const attempt = db.attempts.find((a) => a.id === id);
    if (!attempt || attempt.candidateId !== user.id) throw new ApiError(403, "Not your attempt");
    const existing = db.scratchpads.find((s) => s.attemptId === id);
    if (existing) {
      existing.content = input.content;
      existing.strokes = input.strokes;
      existing.updatedAt = new Date().toISOString();
    } else {
      db.scratchpads.push({
        attemptId: id,
        content: input.content,
        strokes: input.strokes,
        updatedAt: new Date().toISOString(),
      });
    }
  });
  return ok({ ok: true });
}
