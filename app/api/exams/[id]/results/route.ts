import { z } from "zod";
import { requireRole } from "@/lib/server/auth";
import { writeDB } from "@/lib/server/db";
import { parseBody, routeParams } from "@/lib/server/http";
import { ApiError, ok, pushAudit } from "@/lib/server/utils";

const schema = z.object({ published: z.boolean() });

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireRole("EXAMINER");
  const { published } = await parseBody(req, schema);
  const { id } = await routeParams(ctx.params);
  await writeDB(async (db) => {
    const exam = db.exams.find((e) => e.id === id);
    if (!exam) throw new ApiError(404, "Exam not found");
    if (exam.ownerId !== user.id && user.role !== "ADMIN") throw new ApiError(403, "Not your exam");
    const before = exam.resultsPublished;
    exam.resultsPublished = published;
    pushAudit(db, user.id, published ? "PUBLISH_RESULTS" : "HIDE_RESULTS", "Exam", id, before, published);
  });
  return ok({ resultsPublished: published });
}
