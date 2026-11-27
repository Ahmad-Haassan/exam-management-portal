import { requireRole } from "@/lib/server/auth";
import { readDB } from "@/lib/server/db";
import { routeParams } from "@/lib/server/http";
import { examAnalytics } from "@/lib/server/grading";
import { ok } from "@/lib/server/utils";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  await requireRole("EXAMINER");
  const { id } = await routeParams(ctx.params);
  const db = await readDB();
  const url = new URL(req.url);
  return ok({ analytics: examAnalytics(db, id, url.searchParams.get("sandbox") === "1") });
}
