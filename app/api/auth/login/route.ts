import { NextResponse } from "next/server";
import { loginSchema } from "@/lib/shared/schemas";
import { createSessionToken, setSessionCookie, toPublicUser } from "@/lib/server/auth";
import { readDB } from "@/lib/server/db";
import { parseBody } from "@/lib/server/http";
import { ApiError, errorResponse, hashPassword } from "@/lib/server/utils";

const attempts = new Map<string, { count: number; resetAt: number }>();

export async function POST(req: Request) {
  try {
    const { email, password } = await parseBody(req, loginSchema);
    const key = email.toLowerCase();
    const bucket = attempts.get(key);
    if (bucket && bucket.resetAt > Date.now() && bucket.count >= 6) {
      throw new ApiError(429, "Too many attempts. Try again in a minute.");
    }

    const db = await readDB();
    const user = db.users.find((u) => u.email.toLowerCase() === key);
    if (!user || !user.active || user.passwordHash !== hashPassword(password)) {
      attempts.set(key, {
        count: (bucket && bucket.resetAt > Date.now() ? bucket.count : 0) + 1,
        resetAt: Date.now() + 60_000,
      });
      throw new ApiError(401, "Invalid email or password");
    }
    attempts.delete(key);

    const res = NextResponse.json({ user: toPublicUser(user) });
    setSessionCookie(res, createSessionToken(user.id, user.role));
    return res;
  } catch (error) {
    return errorResponse(error);
  }
}
