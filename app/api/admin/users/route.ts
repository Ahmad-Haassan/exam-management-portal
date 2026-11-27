import { z } from "zod";
import { requireRole, toPublicUser } from "@/lib/server/auth";
import { writeDB } from "@/lib/server/db";
import { parseBody } from "@/lib/server/http";
import { ApiError, hashPassword, now, ok, pushAudit, uid } from "@/lib/server/utils";

const createSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  role: z.enum(["ADMIN", "EXAMINER", "CANDIDATE"]),
  password: z.string().min(6).default("changeme123"),
});
const patchSchema = z.object({
  id: z.string(),
  role: z.enum(["ADMIN", "EXAMINER", "CANDIDATE"]).optional(),
  active: z.boolean().optional(),
  mfaEnabled: z.boolean().optional(),
});

export async function GET() {
  await requireRole("ADMIN");
  const db = await writeDB((d) => d);
  return ok({ users: db.users.map(toPublicUser) });
}

export async function POST(req: Request) {
  const admin = await requireRole("ADMIN");
  const input = await parseBody(req, createSchema);
  const user = await writeDB(async (db) => {
    const email = input.email.toLowerCase();
    if (db.users.some((u) => u.email.toLowerCase() === email)) throw new ApiError(409, "Email already in use");
    const created = {
      id: uid("usr"),
      name: input.name,
      email,
      passwordHash: hashPassword(input.password),
      role: input.role,
      active: true,
      prefs: {
        fontSize: "md" as const,
        theme: "light" as const,
        highContrast: false,
        palettePosition: "left" as const,
        splitLayout: true,
      },
      createdAt: now(),
    };
    db.users.push(created);
    pushAudit(db, admin.id, "INVITE_USER", "User", created.id, undefined, { email, role: created.role });
    return created;
  });
  return ok({ user: toPublicUser(user) }, 201);
}

export async function PATCH(req: Request) {
  const admin = await requireRole("ADMIN");
  const input = await parseBody(req, patchSchema);
  const updated = await writeDB(async (db) => {
    const user = db.users.find((u) => u.id === input.id);
    if (!user) throw new ApiError(404, "User not found");
    const before = { role: user.role, active: user.active, mfaEnabled: user.mfaEnabled };
    if (input.role) user.role = input.role;
    if (input.active !== undefined) user.active = input.active;
    if (input.mfaEnabled !== undefined) user.mfaEnabled = input.mfaEnabled;
    pushAudit(db, admin.id, "UPDATE_USER", "User", user.id, before, {
      role: user.role,
      active: user.active,
      mfaEnabled: user.mfaEnabled,
    });
    return user;
  });
  return ok({ user: toPublicUser(updated) });
}

export async function DELETE(req: Request) {
  const admin = await requireRole("ADMIN");
  const url = new URL(req.url);
  const id = url.searchParams.get("id");
  if (!id) throw new ApiError(400, "id is required");
  await writeDB(async (db) => {
    const user = db.users.find((u) => u.id === id);
    if (!user) throw new ApiError(404, "User not found");
    if (user.id === admin.id) throw new ApiError(400, "You cannot deactivate yourself");
    user.active = false;
    pushAudit(db, admin.id, "DEACTIVATE_USER", "User", id, true, false);
  });
  return ok({ ok: true });
}
