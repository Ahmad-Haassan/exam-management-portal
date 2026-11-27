import { NextResponse } from "next/server";
import { registerSchema } from "@/lib/shared/schemas";
import { createSessionToken, setSessionCookie, toPublicUser } from "@/lib/server/auth";
import { writeDB } from "@/lib/server/db";
import { parseBody } from "@/lib/server/http";
import { ApiError, errorResponse, hashPassword, now, uid } from "@/lib/server/utils";

export async function POST(req: Request) {
  try {
    const input = await parseBody(req, registerSchema);
    const user = await writeDB((db) => {
      const email = input.email.toLowerCase();
      if (db.users.some((u) => u.email.toLowerCase() === email)) {
        throw new ApiError(409, "An account with this email already exists");
      }
      const created = {
        id: uid("usr"),
        name: input.name,
        email,
        passwordHash: hashPassword(input.password),
        role: "CANDIDATE" as const,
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
      return created;
    });
    const res = NextResponse.json({ user: toPublicUser(user) });
    setSessionCookie(res, createSessionToken(user.id, user.role));
    return res;
  } catch (error) {
    return errorResponse(error);
  }
}
