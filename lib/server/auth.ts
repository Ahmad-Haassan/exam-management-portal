import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { PublicUser, Role, User } from "@/lib/shared/types";
import { readDB } from "./db";
import { ApiError, hmac, now, safeEqual } from "./utils";

export const SESSION_COOKIE = "exam_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 12;

type SessionPayload = { userId: string; role: Role; exp: number; iat: number };

export const toPublicUser = (user: User): PublicUser => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  active: user.active,
  prefs: user.prefs,
  mfaEnabled: user.mfaEnabled,
});

export function createSessionToken(userId: string, role: Role) {
  const iat = Date.now();
  const payload: SessionPayload = { userId, role, iat, exp: iat + SESSION_TTL_MS };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${hmac(body)}`;
}

export function setSessionCookie(res: NextResponse, token: string) {
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_MS / 1000,
  });
}

export function clearSessionCookie(res: NextResponse) {
  res.cookies.set(SESSION_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig || !safeEqual(sig, hmac(body))) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as SessionPayload;
    if (payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function getCurrentUser(): Promise<User | null> {
  const session = await getSession();
  if (!session) return null;
  const db = await readDB();
  const user = db.users.find((u) => u.id === session.userId);
  return user && user.active ? user : null;
}

export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) throw new ApiError(401, "Please sign in");
  return user;
}

const rank: Record<Role, number> = { CANDIDATE: 1, EXAMINER: 2, ADMIN: 3 };

export async function requireRole(...roles: Role[]): Promise<User> {
  const user = await requireUser();
  const minimum = Math.min(...roles.map((r) => rank[r]));
  if (rank[user.role] < minimum && !roles.includes(user.role)) {
    throw new ApiError(403, "You do not have access to this resource");
  }
  return user;
}

export async function requireOwner(ownerId: string): Promise<User> {
  const user = await requireUser();
  if (user.id !== ownerId && user.role !== "ADMIN") {
    throw new ApiError(403, "This resource belongs to another user");
  }
  return user;
}

export async function audit(
  actorId: string,
  action: string,
  entity: string,
  entityId?: string,
  before?: unknown,
  after?: unknown,
) {
  const { writeDB } = await import("./db");
  await writeDB((db) => {
    db.auditLogs.unshift({
      id: `audit_${Date.now().toString(36)}`,
      actorId,
      action,
      entity,
      entityId,
      before,
      after,
      at: now(),
    });
  });
}
