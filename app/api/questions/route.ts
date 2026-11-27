import { questionSchema } from "@/lib/shared/schemas";
import { requireRole } from "@/lib/server/auth";
import { writeDB } from "@/lib/server/db";
import { parseBody } from "@/lib/server/http";
import { ok, pushAudit, uid } from "@/lib/server/utils";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const user = await requireRole("EXAMINER");
  const db = await writeDB((d) => d);
  const url = new URL(req.url);
  const category = url.searchParams.get("category");
  const difficulty = url.searchParams.get("difficulty");
  const type = url.searchParams.get("type");
  const search = url.searchParams.get("search")?.toLowerCase() ?? "";
  const questions = db.questions
    .filter((q) => q.ownerId === user.id || user.role === "ADMIN")
    .filter((q) => !category || q.categoryId === category)
    .filter((q) => !difficulty || q.difficulty === Number(difficulty))
    .filter((q) => !type || q.type === type)
    .filter((q) => !search || q.text.toLowerCase().includes(search))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return ok({ questions });
}

export async function POST(req: Request) {
  const user = await requireRole("EXAMINER");
  const input = await parseBody(req, questionSchema);
  if (input.type !== "WRITTEN" && !input.options.some((o) => o.isCorrect)) {
    throw new Error("At least one option must be marked correct");
  }
  const created = await writeDB(async (db) => {
    const question = {
      id: uid("q"),
      ownerId: user.id,
      categoryId: input.categoryId,
      type: input.type,
      difficulty: input.difficulty,
      text: input.text,
      marks: input.marks,
      negativeMarking: input.negativeMarking,
      explanation: input.explanation,
      options: input.options.map((o) => ({ ...o, id: o.id ?? uid("opt") })),
      createdAt: new Date().toISOString(),
    };
    db.questions.push(question);
    pushAudit(db, user.id, "CREATE_QUESTION", "Question", question.id, undefined, question.text);
    return question;
  });
  return ok({ question: created }, 201);
}
