import { prefsSchema } from "@/lib/shared/schemas";
import { requireUser, toPublicUser } from "@/lib/server/auth";
import { writeDB } from "@/lib/server/db";
import { parseBody } from "@/lib/server/http";
import { ok, pushAudit } from "@/lib/server/utils";

export async function POST(req: Request) {
  const user = await requireUser();
  const prefs = await parseBody(req, prefsSchema);
  const updated = await writeDB(async (db) => {
    const current = db.users.find((u) => u.id === user.id)!;
    const before = { ...current.prefs };
    current.prefs = prefs;
    pushAudit(db, user.id, "UPDATE_PREFS", "User", user.id, before, prefs);
    return current;
  });
  return ok({ user: toPublicUser(updated) });
}
