import { z } from "zod";
import { requireRole, requireUser } from "@/lib/server/auth";
import { writeDB } from "@/lib/server/db";
import { parseBody, routeParams } from "@/lib/server/http";
import { ok, pushAudit, uid } from "@/lib/server/utils";

const schema = z.object({ message: z.string().min(1).max(1000) });

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await routeParams(ctx.params);
  const db = await writeDB((d) => d);
  return ok({
    announcements: db.announcements
      .filter((a) => a.examId === id)
      .sort((a, b) => b.at.localeCompare(a.at)),
  });
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireRole("EXAMINER");
  const { message } = await parseBody(req, schema);
  const { id } = await routeParams(ctx.params);
  const announcement = await writeDB(async (db) => {
    const exam = db.exams.find((e) => e.id === id);
    if (!exam) throw new Error("Exam not found");
    if (exam.ownerId !== user.id && user.role !== "ADMIN") throw new Error("Not your exam");
    const item = { id: uid("ann"), examId: id, message, at: new Date().toISOString(), authorId: user.id };
    db.announcements.push(item);
    pushAudit(db, user.id, "ANNOUNCEMENT", "Exam", id, undefined, message);
    return item;
  });
  return ok({ announcement }, 201);
}
