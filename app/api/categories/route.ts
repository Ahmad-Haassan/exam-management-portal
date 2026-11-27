import { requireUser } from "@/lib/server/auth";
import { readDB } from "@/lib/server/db";
import { ok } from "@/lib/server/utils";

export async function GET() {
  await requireUser();
  const db = await readDB();
  return ok({ categories: db.categories });
}
