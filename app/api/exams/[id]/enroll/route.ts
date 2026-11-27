import { enrollmentSchema } from "@/lib/shared/schemas";
import { requireRole } from "@/lib/server/auth";
import { writeDB } from "@/lib/server/db";
import { parseBody, routeParams } from "@/lib/server/http";
import { ApiError, hashPassword, now, ok, pushAudit, uid } from "@/lib/server/utils";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  await requireRole("EXAMINER");
  const { id } = await routeParams(ctx.params);
  const db = await writeDB((d) => d);
  const users = new Map(db.users.map((u) => [u.id, u]));
  return ok({
    enrollments: db.enrollments
      .filter((e) => e.examId === id)
      .map((e) => ({ ...e, user: users.get(e.candidateId) })),
  });
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireRole("EXAMINER");
  const { emails } = await parseBody(req, enrollmentSchema);
  const { id } = await routeParams(ctx.params);
  const result = await writeDB(async (db) => {
    const exam = db.exams.find((e) => e.id === id);
    if (!exam) throw new ApiError(404, "Exam not found");
    if (exam.ownerId !== user.id && user.role !== "ADMIN") throw new ApiError(403, "Not your exam");
    const added: string[] = [];
    const skipped: string[] = [];
    for (const raw of emails) {
      const email = raw.toLowerCase().trim();
      let candidate = db.users.find((u) => u.email.toLowerCase() === email);
      if (!candidate) {
        candidate = {
          id: uid("usr"),
          name: email.split("@")[0]!.replace(/[._]/g, " "),
          email,
          passwordHash: hashPassword("student123"),
          role: "CANDIDATE",
          active: true,
          prefs: {
            fontSize: "md",
            theme: "light",
            highContrast: false,
            palettePosition: "left",
            splitLayout: true,
          },
          createdAt: now(),
        };
        db.users.push(candidate);
      }
      if (candidate.role !== "CANDIDATE") {
        skipped.push(`${email}: not a candidate account`);
        continue;
      }
      if (db.enrollments.some((e) => e.examId === id && e.candidateId === candidate!.id)) {
        skipped.push(`${email}: already enrolled`);
        continue;
      }
      db.enrollments.push({
        id: uid("enr"),
        examId: id,
        candidateId: candidate.id,
        status: "ENROLLED",
        createdAt: now(),
      });
      added.push(email);
    }
    pushAudit(db, user.id, "ENROLL_CANDIDATES", "Exam", id, undefined, { added, skipped });
    return { added, skipped };
  });
  return ok(result);
}
