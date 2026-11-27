import { requireRole, toPublicUser } from "@/lib/server/auth";
import { readDB } from "@/lib/server/db";
import { ok } from "@/lib/server/utils";

export async function GET() {
  await requireRole("EXAMINER");
  const db = await readDB();
  return ok({ users: db.users.filter((u) => u.role === "CANDIDATE").map(toPublicUser) });
}
