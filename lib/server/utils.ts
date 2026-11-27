import crypto from "node:crypto";

export const now = () => new Date().toISOString();

export const uid = (prefix = "id") =>
  `${prefix}_${crypto.randomBytes(9).toString("hex")}`;

export const sha256 = (value: string) => crypto.createHash("sha256").update(value).digest("hex");

export const hmac = (value: string, secret = process.env.SESSION_SECRET || "mock-secret") =>
  crypto.createHmac("sha256", secret).update(value).digest("hex");

export const hashPassword = (password: string) => sha256(`exam-salt::${password}`);

export const safeEqual = (a: string, b: string) => {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
};

export const maskName = (name: string) =>
  name.length <= 2 ? `${name[0] || "*"}*` : `${name[0]}${"*".repeat(name.length - 2)}${name.at(-1)}`;

export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

export const parseDate = (value: string | Date) => new Date(value).getTime();

export const isWindowOpen = (exam: { startAt: string; endAt: string }, at = Date.now()) =>
  at >= parseDate(exam.startAt) && at <= parseDate(exam.endAt);

export const examStatus = (exam: {
  isPublished: boolean;
  startAt: string;
  endAt: string;
}): "DRAFT" | "PUBLISHED" | "ONGOING" | "COMPLETED" => {
  if (!exam.isPublished) return "DRAFT";
  const t = Date.now();
  if (t < parseDate(exam.startAt)) return "PUBLISHED";
  if (t <= parseDate(exam.endAt)) return "ONGOING";
  return "COMPLETED";
};

export function pushAudit(
  db: { auditLogs: Array<{ id: string; actorId: string; action: string; entity: string; entityId?: string; before?: unknown; after?: unknown; at: string }> },
  actorId: string,
  action: string,
  entity: string,
  entityId?: string,
  before?: unknown,
  after?: unknown,
) {
  db.auditLogs.unshift({
    id: `audit_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    actorId,
    action,
    entity,
    entityId,
    before,
    after,
    at: now(),
  });
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export const errorResponse = (error: unknown) => {
  if (error instanceof ApiError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return Response.json({ error: "Internal server error" }, { status: 500 });
};

export const ok = (data: unknown, status = 200) => Response.json(data, { status });

export const numericScore = (value: number) => Math.round(value * 100) / 100;

export const pick = <T extends object, K extends keyof T>(obj: T, keys: K[]): Pick<T, K> => {
  const out = {} as Pick<T, K>;
  for (const key of keys) out[key] = obj[key];
  return out;
};
