import { z } from "zod";

export const roleSchema = z.enum(["ADMIN", "EXAMINER", "CANDIDATE"]);
export const questionTypeSchema = z.enum(["SINGLE", "MULTI", "WRITTEN"]);
export const difficultySchema = z.union([z.literal(1), z.literal(2), z.literal(3)]);

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

export const registerSchema = loginSchema.extend({
  name: z.string().min(2).max(80),
});

export const optionSchema = z.object({
  id: z.string().optional(),
  text: z.string().min(1).max(500),
  isCorrect: z.boolean().default(false),
});

export const questionSchema = z.object({
  id: z.string().optional(),
  categoryId: z.string().min(1),
  type: questionTypeSchema,
  difficulty: difficultySchema,
  text: z.string().min(5).max(4000),
  marks: z.number().min(1).max(100),
  negativeMarking: z.number().min(0).max(100).default(0),
  explanation: z.string().max(2000).default(""),
  options: z.array(optionSchema).min(0).max(12),
});

export const blueprintSchema = z.record(
  z.object({
    easy: z.number().int().min(0).max(100),
    medium: z.number().int().min(0).max(100),
    hard: z.number().int().min(0).max(100),
  }),
);

export const examSchema = z.object({
  title: z.string().min(3).max(160),
  instructions: z.string().max(5000).default(""),
  startAt: z.string().datetime(),
  endAt: z.string().datetime(),
  durationMin: z.number().int().min(1).max(600),
  shuffleQuestions: z.boolean().default(true),
  shuffleOptions: z.boolean().default(true),
  blueprint: blueprintSchema.default({}),
  graceSec: z.number().int().min(0).max(600).default(30),
  passPercent: z.number().min(0).max(100).default(40),
  questionIds: z.array(z.string()).default([]),
});

export const answerSchema = z.object({
  questionId: z.string().min(1),
  selected: z.array(z.string()).default([]),
  text: z.string().default(""),
  marked: z.boolean().default(false),
  clientSeq: z.number().int().min(0),
  savedAt: z.string().datetime(),
});

export const answersBatchSchema = z.object({
  answers: z.array(answerSchema).max(500),
});

export const eventSchema = z.object({
  type: z.enum([
    "TAB_BLUR",
    "TAB_FOCUS",
    "FULLSCREEN_EXIT",
    "FULLSCREEN_ENTER",
    "PASTE",
    "DISCONNECT",
    "RECONNECT",
    "SAVE",
    "LOCK",
    "VIOLATION",
    "UNLOCK",
    "RESUME",
    "EMERGENCY_UNLOCK",
    "INCIDENT",
  ]),
  meta: z.record(z.unknown()).default({}),
});

export const disputeSchema = z.object({
  questionId: z.string().optional(),
  type: z.enum(["GRADING", "AMBIGUOUS", "TECHNICAL"]),
  reason: z.string().min(10).max(2000),
});

export const disputeResolveSchema = z.object({
  action: z.enum(["REJECT", "REGRADE", "AMBIGUOUS", "TECHNICAL"]),
  resolution: z.string().min(5).max(2000),
  manualScore: z.number().min(0).optional(),
});

export const scratchpadSchema = z.object({
  content: z.string().max(20000),
  strokes: z.array(z.unknown()).max(500),
});

export const enrollmentSchema = z.object({
  emails: z.array(z.string().email()).max(500),
});

export const importSchema = z.object({
  rows: z.array(z.record(z.unknown())).max(1000),
  kind: z.enum(["candidates", "questions"]),
});

export const prefsSchema = z.object({
  fontSize: z.enum(["sm", "md", "lg"]),
  theme: z.enum(["light", "dark", "system"]),
  highContrast: z.boolean(),
  palettePosition: z.enum(["left", "right"]),
  splitLayout: z.boolean(),
});
