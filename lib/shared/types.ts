export type Role = "ADMIN" | "EXAMINER" | "CANDIDATE";
export type QuestionType = "SINGLE" | "MULTI" | "WRITTEN";
export type AttemptStatus = "IN_PROGRESS" | "SUBMITTED" | "EXPIRED" | "GRADED";
export type DisputeStatus = "OPEN" | "REJECTED" | "REGRADED" | "AMBIGUOUS" | "TECHNICAL" | "RESOLVED";
export type DisputeType = "GRADING" | "AMBIGUOUS" | "TECHNICAL";
export type EventType =
  | "TAB_BLUR"
  | "TAB_FOCUS"
  | "FULLSCREEN_EXIT"
  | "FULLSCREEN_ENTER"
  | "PASTE"
  | "DISCONNECT"
  | "RECONNECT"
  | "SAVE"
  | "LOCK"
  | "VIOLATION"
  | "UNLOCK"
  | "RESUME"
  | "EMERGENCY_UNLOCK"
  | "INCIDENT";

export interface Prefs {
  fontSize: "sm" | "md" | "lg";
  theme: "light" | "dark" | "system";
  highContrast: boolean;
  palettePosition: "left" | "right";
  splitLayout: boolean;
}

export interface User {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  supabaseUserId?: string;
  role: Role;
  active: boolean;
  prefs: Prefs;
  createdAt: string;
  mfaEnabled?: boolean;
}

export interface Option {
  id: string;
  text: string;
  isCorrect: boolean;
}

export interface Category {
  id: string;
  name: string;
}

export interface Question {
  id: string;
  ownerId: string;
  categoryId: string;
  type: QuestionType;
  difficulty: 1 | 2 | 3;
  text: string;
  marks: number;
  negativeMarking: number;
  explanation: string;
  options: Option[];
  createdAt: string;
}

export interface BlueprintQuota {
  easy: number;
  medium: number;
  hard: number;
}

export interface Exam {
  id: string;
  ownerId: string;
  title: string;
  instructions: string;
  startAt: string;
  endAt: string;
  durationMin: number;
  totalMarks: number;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  blueprint: Record<string, BlueprintQuota>;
  resultsPublished: boolean;
  graceSec: number;
  isPublished: boolean;
  seed: string;
  seedCommitment: string;
  seedRevealed: boolean;
  passPercent: number;
  createdAt: string;
}

export interface ExamQuestion {
  examId: string;
  questionId: string;
  marks: number;
  order: number;
}

export interface Enrollment {
  id: string;
  examId: string;
  candidateId: string;
  status: "ENROLLED" | "BLOCKED";
  createdAt: string;
}

export interface SnapshotQuestion {
  questionId: string;
  text: string;
  type: QuestionType;
  difficulty: number;
  marks: number;
  negativeMarking: number;
  explanation: string;
  categoryId: string;
  options: Array<{ id: string; text: string; isCorrect: boolean }>;
  order: number;
}

export interface Attempt {
  id: string;
  examId: string;
  candidateId: string;
  isSandbox: boolean;
  startedAt: string;
  deadlineAt: string;
  submittedAt?: string;
  status: AttemptStatus;
  score: number;
  balanceScore: number;
  verifyCode: string;
  seed: string;
  paperSnapshot: SnapshotQuestion[];
  lastHash: string;
  chainSeq: number;
  acknowledgedPolicy: boolean;
  fullscreenExits: number;
  tabBlurs: number;
  pasteCount: number;
  resumedCount: number;
}

export interface Answer {
  attemptId: string;
  questionId: string;
  selected: string[];
  text: string;
  marked: boolean;
  savedAt: string;
  clientSeq: number;
  seq: number;
  awarded: number;
  feedback: string;
  prevHash: string;
  hash: string;
}

export interface ChainEvent {
  id: string;
  attemptId: string;
  type: EventType;
  meta: Record<string, unknown>;
  at: string;
  seq: number;
  prevHash: string;
  hash: string;
}

export interface Receipt {
  id: string;
  attemptId: string;
  answerHash: string;
  clientSeq: number;
  questionId: string;
  serverTime: string;
  sig: string;
}

export interface Announcement {
  id: string;
  examId: string;
  message: string;
  at: string;
  authorId: string;
}

export interface Dispute {
  id: string;
  attemptId: string;
  examId: string;
  candidateId: string;
  questionId?: string;
  type: DisputeType;
  reason: string;
  status: DisputeStatus;
  resolution: string;
  resolverId?: string;
  candidate?: string;
  createdAt: string;
  decidedAt?: string;
  scoreBefore?: number;
  scoreAfter?: number;
}

export interface AuditLog {
  id: string;
  actorId: string;
  action: string;
  entity: string;
  entityId?: string;
  before?: unknown;
  after?: unknown;
  at: string;
}

export interface Scratchpad {
  attemptId: string;
  content: string;
  strokes: unknown[];
  updatedAt: string;
}

export interface LockEvent {
  id: string;
  attemptId: string;
  type: "LOCK" | "VIOLATION" | "UNLOCK" | "RESUME";
  actorId?: string;
  at: string;
  seq: number;
  prevHash: string;
  hash: string;
}

export interface UnlockCode {
  id: string;
  attemptId: string;
  issuedBy: string;
  codeHash: string;
  expiresAt: string;
  usedAt?: string;
  createdAt: string;
}

export interface DB {
  users: User[];
  categories: Category[];
  questions: Question[];
  exams: Exam[];
  examQuestions: ExamQuestion[];
  enrollments: Enrollment[];
  attempts: Attempt[];
  answers: Answer[];
  events: ChainEvent[];
  receipts: Receipt[];
  announcements: Announcement[];
  disputes: Dispute[];
  auditLogs: AuditLog[];
  scratchpads: Scratchpad[];
  lockEvents: LockEvent[];
  unlockCodes: UnlockCode[];
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  active: boolean;
  prefs: Prefs;
  mfaEnabled?: boolean;
}

export interface PublicQuestion {
  id: string;
  categoryId: string;
  type: QuestionType;
  difficulty: number;
  text: string;
  marks: number;
  negativeMarking: number;
  options: Array<{ id: string; text: string }>;
  order: number;
}

export interface ExamSummary {
  id: string;
  title: string;
  startAt: string;
  endAt: string;
  durationMin: number;
  totalMarks: number;
  status: "DRAFT" | "PUBLISHED" | "ONGOING" | "COMPLETED";
  enrolled: number;
  attempts: number;
  resultsPublished: boolean;
  isPublished: boolean;
  createdAt: string;
}

export interface ExamAnalytics {
  attempts: number;
  graded: number;
  average: number;
  highest: number;
  lowest: number;
  passRate: number;
  distribution: Array<{ band: string; count: number }>;
  questions: Array<{
    questionId: string;
    text: string;
    attempted: number;
    correct: number;
    pctCorrect: number;
    skipRate: number;
    commonWrong: string;
    difficultyIndex: number;
  }>;
}

export interface FairnessReport {
  papers: number;
  min: number;
  max: number;
  mean: number;
  spread: number;
  withinTolerance: number;
}
