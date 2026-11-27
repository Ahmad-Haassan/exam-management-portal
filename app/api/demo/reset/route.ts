import { requireRole } from "@/lib/server/auth";
import { resetDB } from "@/lib/server/db";
import { ok } from "@/lib/server/utils";

export async function POST() {
  await requireRole("ADMIN");
  await resetDB();
  return ok({ reset: true });
}
