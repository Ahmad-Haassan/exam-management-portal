import { requireRole } from "@/lib/server/auth";
import { readDB } from "@/lib/server/db";
import { ok } from "@/lib/server/utils";

export async function GET() {
  await requireRole("ADMIN");
  const db = await readDB();
  const users = new Map(db.users.map((u) => [u.id, u.name]));
  return ok({
    logs: db.auditLogs.slice(0, 300).map((log) => ({ ...log, actor: users.get(log.actorId) ?? log.actorId })),
  });
}
