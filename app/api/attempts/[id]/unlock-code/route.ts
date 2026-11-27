import { requireRole } from "@/lib/server/auth";
import { readDB, writeDB } from "@/lib/server/db";
import { routeParams } from "@/lib/server/http";
import { ApiError, ok, pushAudit, sha256, uid } from "@/lib/server/utils";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  await requireRole("EXAMINER");
  const { id } = await routeParams(ctx.params);
  const db = await readDB();
  return ok({
    codes: db.unlockCodes
      .filter((c) => c.attemptId === id)
      .map(({ codeHash: _hash, ...rest }) => rest)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  });
}

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireRole("EXAMINER");
  const { id } = await routeParams(ctx.params);
  const issued = await writeDB(async (db) => {
    const attempt = db.attempts.find((a) => a.id === id);
    if (!attempt) throw new ApiError(404, "Attempt not found");
    const exam = db.exams.find((e) => e.id === attempt.examId);
    if (!exam || (exam.ownerId !== user.id && user.role !== "ADMIN")) throw new ApiError(403, "Not your exam");
    const code = String(Math.floor(100000 + Math.random() * 900000));
    const row = {
      id: uid("unlock"),
      attemptId: id,
      issuedBy: user.id,
      codeHash: sha256(code),
      expiresAt: new Date(Date.now() + 2 * 60_000).toISOString(),
      createdAt: new Date().toISOString(),
    };
    db.unlockCodes.push(row);
    pushAudit(db, user.id, "ISSUE_UNLOCK_CODE", "Attempt", id, undefined, { expiresAt: row.expiresAt });
    return { code, expiresAt: row.expiresAt };
  });
  return ok(issued, 201);
}
