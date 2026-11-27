import { importSchema } from "@/lib/shared/schemas";
import { requireRole } from "@/lib/server/auth";
import { writeDB } from "@/lib/server/db";
import { parseBody } from "@/lib/server/http";
import { hashPassword, now, ok, pushAudit, uid, ApiError } from "@/lib/server/utils";

export async function POST(req: Request) {
  const user = await requireRole("EXAMINER");
  const { rows, kind } = await parseBody(req, importSchema);
  const result = await writeDB(async (db) => {
    const errors: Array<{ row: number; message: string }> = [];
    let imported = 0;
    rows.forEach((row, index) => {
      const number = index + 1;
      try {
        if (kind === "candidates") {
          const email = String(row.email ?? "").trim().toLowerCase();
          if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error("invalid email");
          if (!db.users.some((u) => u.email.toLowerCase() === email)) {
            db.users.push({
              id: uid("usr"),
              name: String(row.name ?? email.split("@")[0]),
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
            });
          }
        } else {
          const text = String(row.text ?? row.question ?? "").trim();
          if (text.length < 5) throw new Error("question text too short");
          const type = String(row.type ?? "SINGLE").toUpperCase();
          if (!["SINGLE", "MULTI", "WRITTEN"].includes(type)) throw new Error("invalid type");
          const rawOptions = String(row.options ?? "")
            .split("|")
            .map((s) => s.trim())
            .filter(Boolean);
          const options = rawOptions.map((value, i) => ({
            id: uid("opt"),
            text: value.replace(/^\*/, "").trim(),
            isCorrect: value.startsWith("*"),
          }));
          if (type !== "WRITTEN" && !options.some((o) => o.isCorrect)) throw new Error("mark one correct option with *");
          db.questions.push({
            id: uid("q"),
            ownerId: user.id,
            categoryId: String(row.categoryId ?? "cat_algebra"),
            type: type as "SINGLE" | "MULTI" | "WRITTEN",
            difficulty: Math.min(3, Math.max(1, Number(row.difficulty ?? 1))) as 1 | 2 | 3,
            text,
            marks: Math.max(1, Number(row.marks ?? 2)),
            negativeMarking: Math.max(0, Number(row.negative ?? 0)),
            explanation: String(row.explanation ?? ""),
            options,
            createdAt: now(),
          });
        }
        imported++;
      } catch (error) {
        errors.push({ row: number, message: error instanceof Error ? error.message : "invalid row" });
      }
    });
    pushAudit(db, user.id, "IMPORT", kind, undefined, undefined, { imported, failed: errors.length });
    return { imported, failed: errors.length, errors };
  });
  return ok(result);
}
