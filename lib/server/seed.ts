import type { DB, Exam, Question, User } from "@/lib/shared/types";
import { GENESIS, recordHash, signReceipt } from "./chain";
import { hashPassword, now, sha256, uid } from "./utils";

const iso = (offsetMin: number) => new Date(Date.now() + offsetMin * 60_000).toISOString();

const defaultPrefs = {
  fontSize: "md" as const,
  theme: "light" as const,
  highContrast: false,
  palettePosition: "left" as const,
  splitLayout: true,
};

const user = (id: string, name: string, email: string, role: User["role"], password: string): User => ({
  id,
  name,
  email,
  passwordHash: hashPassword(password),
  role,
  active: true,
  prefs: { ...defaultPrefs },
  createdAt: iso(-60 * 24),
});

function buildQuestions(ownerId: string): Question[] {
  const out: Question[] = [];
  const cats = ["cat_algebra", "cat_biology", "cat_history", "cat_physics"];
  const topics = [
    ["If 3x + 7 = 22, what is x?", "3", "4", "5", "6", "4"],
    ["What is the value of 2⁵ × 2³?", "2⁸", "2¹⁵", "4⁸", "10⁸", "2⁸"],
    ["A shop discounts 20% on Rs. 500. What is the price?", "Rs. 400", "Rs. 420", "Rs. 480", "Rs. 380", "Rs. 400"],
    ["Which number is prime?", "27", "37", "51", "63", "37"],
    ["If the ratio 2:3 is scaled to 10, what is the second term?", "12", "15", "18", "20", "15"],
    ["Solve: 7 − 2(3 − x) = 9", "4", "5", "6", "7", "5"],
    ["The mean of 4, 8, 10 and 14 is?", "8", "9", "10", "12", "9"],
    ["Which fraction is largest?", "3/7", "4/9", "5/11", "1/2", "1/2"],
    ["What is 15% of 240?", "32", "36", "40", "44", "36"],
    ["A square has perimeter 36 cm. Its area is?", "72", "81", "90", "100", "81"],
    ["Which organelle produces most ATP?", "Ribosome", "Mitochondrion", "Nucleus", "Golgi", "Mitochondrion"],
    ["The powerhouse of the cell is also involved in?", "Photosynthesis", "Cellular respiration", "Translation", "Lysosome formation", "Cellular respiration"],
    ["Which blood cells fight infection?", "RBC", "Platelets", "WBC", "Plasma", "WBC"],
    ["DNA is mainly found in the?", "Nucleus", "Cytoplasm", "Cell wall", "Ribosome", "Nucleus"],
    ["The process of making food in plants is?", "Respiration", "Photosynthesis", "Transpiration", "Digestion", "Photosynthesis"],
    ["Which molecule carries oxygen in blood?", "Hemoglobin", "Insulin", "Chlorophyll", "Collagen", "Hemoglobin"],
    ["The basic unit of life is?", "Atom", "Cell", "Molecule", "Tissue", "Cell"],
    ["Which part of the brain controls balance?", "Cerebrum", "Cerebellum", "Medulla", "Hypothalamus", "Cerebellum"],
    ["In which year did Pakistan gain independence?", "1945", "1947", "1950", "1956", "1947"],
    ["Who was the first Prime Minister of Pakistan?", "Liaquat Ali Khan", "Benazir Bhutto", "Nawaz Sharif", "Zulfikar Ali Bhutto", "Liaquat Ali Khan"],
    ["The Minar-e-Pakistan is located in?", "Karachi", "Lahore", "Islamabad", "Peshawar", "Lahore"],
    ["The Indus River flows mainly through?", "Sindh", "Balochistan", "Khyber Pakhtunkhwa", "Gilgit", "Sindh"],
    ["Which mountain range lies to the north of Pakistan?", "Himalaya", "Sahara", "Andes", "Alps", "Himalaya"],
    ["The national language of Pakistan is?", "Punjabi", "Sindhi", "Urdu", "Pashto", "Urdu"],
    ["The speed of light in vacuum is approximately?", "3×10⁸ m/s", "3×10⁶ m/s", "3×10¹⁰ m/s", "3×10⁴ m/s", "3×10⁸ m/s"],
    ["Which is a unit of force?", "Joule", "Watt", "Newton", "Pascal", "Newton"],
    ["Acceleration due to gravity on Earth is about?", "9.8 m/s²", "1.6 m/s²", "3.7 m/s²", "24 m/s²", "9.8 m/s²"],
    ["Which law states F = ma?", "Newton's 2nd", "Newton's 1st", "Ohm's", "Boyle's", "Newton's 2nd"],
  ];
  topics.forEach((row, i) => {
    const [text, ...rest] = row;
    const correct = rest[4];
    out.push({
      id: `q_${String(i + 1).padStart(2, "0")}`,
      ownerId,
      categoryId: cats[i % 4],
      type: "SINGLE",
      difficulty: ((i % 3) + 1) as 1 | 2 | 3,
      text: text!,
      marks: 2,
      negativeMarking: i % 4 === 0 ? 0.5 : 0,
      explanation: `The correct answer is ${correct}. Review the underlying concept before the next attempt.`,
      options: [0, 1, 2, 3].map((j) => ({
        id: `q${i + 1}o${j + 1}`,
        text: rest[j]!,
        isCorrect: rest[j] === correct,
      })),
      createdAt: iso(-60 * 24),
    });
  });

  out.push({
    id: "q_multi_01",
    ownerId,
    categoryId: "cat_physics",
    type: "MULTI",
    difficulty: 2,
    text: "Which of the following are SI base units? (Select all that apply)",
    marks: 4,
    negativeMarking: 0,
    explanation: "Metre, kilogram and second are SI base units; newton is derived.",
    options: [
      { id: "m1a", text: "Metre", isCorrect: true },
      { id: "m1b", text: "Kilogram", isCorrect: true },
      { id: "m1c", text: "Second", isCorrect: true },
      { id: "m1d", text: "Newton", isCorrect: false },
    ],
    createdAt: iso(-60 * 24),
  });
  out.push({
    id: "q_multi_02",
    ownerId,
    categoryId: "cat_biology",
    type: "MULTI",
    difficulty: 3,
    text: "Which are found in a eukaryotic cell? (Select all that apply)",
    marks: 4,
    negativeMarking: 0,
    explanation: "Eukaryotes have a nucleus and mitochondria; all three listed are present.",
    options: [
      { id: "m2a", text: "Nucleus", isCorrect: true },
      { id: "m2b", text: "Mitochondrion", isCorrect: true },
      { id: "m2c", text: "Ribosome", isCorrect: true },
      { id: "m2d", text: "Cell wall (in animals)", isCorrect: false },
    ],
    createdAt: iso(-60 * 24),
  });
  out.push({
    id: "q_written_01",
    ownerId,
    categoryId: "cat_history",
    type: "WRITTEN",
    difficulty: 3,
    text: "In 5–6 sentences, explain one economic challenge faced by Pakistan in its first decade.",
    marks: 10,
    negativeMarking: 0,
    explanation: "Look for a clear claim, one concrete example and a linked consequence.",
    options: [],
    createdAt: iso(-60 * 24),
  });
  return out;
}

export function makeSeed(): DB {
  const users: User[] = [
    user("usr_admin", "Dr. Ayesha Khan", "admin@exam.demo", "ADMIN", "admin123"),
    user("usr_examiner", "Prof. Bilal Ahmed", "examiner@exam.demo", "EXAMINER", "examiner123"),
    user("usr_student", "Sana Malik", "sana@exam.demo", "CANDIDATE", "student123"),
    ...Array.from({ length: 7 }, (_, i) =>
      user(`usr_student_${i + 1}`, `Candidate ${i + 1}`, `student${i + 1}@exam.demo`, "CANDIDATE", "student123"),
    ),
  ];
  users[0]!.mfaEnabled = true;
  users[1]!.mfaEnabled = true;

  const categories = [
    { id: "cat_algebra", name: "Mathematics" },
    { id: "cat_biology", name: "Biology" },
    { id: "cat_history", name: "History" },
    { id: "cat_physics", name: "Physics" },
  ];
  const questions = buildQuestions("usr_examiner");
  const seed = "demo-seed-2026";
  const commitment = sha256(seed);

  const exams: Exam[] = [
    {
      id: "exam_live",
      ownerId: "usr_examiner",
      title: "Foundation Assessment — Batch 2026",
      instructions:
        "Answer all questions. Unattempted questions earn zero. You may mark questions for review. Integrity indicators are logged but are not proof of misconduct. The timer is server-controlled and will not extend on reconnect.",
      startAt: iso(-12),
      endAt: iso(48),
      durationMin: 60,
      totalMarks: 40,
      shuffleQuestions: true,
      shuffleOptions: true,
      blueprint: {
        cat_algebra: { easy: 2, medium: 2, hard: 1 },
        cat_biology: { easy: 2, medium: 1, hard: 1 },
        cat_history: { easy: 1, medium: 1, hard: 1 },
        cat_physics: { easy: 1, medium: 1, hard: 1 },
      },
      resultsPublished: false,
      graceSec: 30,
      isPublished: true,
      seed,
      seedCommitment: commitment,
      seedRevealed: false,
      passPercent: 40,
      createdAt: iso(-60 * 48),
    },
    {
      id: "exam_upcoming",
      ownerId: "usr_examiner",
      title: "Midterm Check — Algebra & Physics",
      instructions: "Covers algebraic manipulation and basic mechanics.",
      startAt: iso(60 * 24),
      endAt: iso(60 * 26),
      durationMin: 45,
      totalMarks: 30,
      shuffleQuestions: true,
      shuffleOptions: true,
      blueprint: {
        cat_algebra: { easy: 3, medium: 2, hard: 1 },
        cat_physics: { easy: 2, medium: 2, hard: 1 },
      },
      resultsPublished: false,
      graceSec: 20,
      isPublished: true,
      seed: "upcoming-seed-77",
      seedCommitment: sha256("upcoming-seed-77"),
      seedRevealed: false,
      passPercent: 40,
      createdAt: iso(-60 * 6),
    },
    {
      id: "exam_done",
      ownerId: "usr_examiner",
      title: "Diagnostic Quiz — Biology",
      instructions: "Short diagnostic quiz completed last week.",
      startAt: iso(-60 * 24 * 8),
      endAt: iso(-60 * 24 * 8 + 40),
      durationMin: 40,
      totalMarks: 20,
      shuffleQuestions: true,
      shuffleOptions: true,
      blueprint: { cat_biology: { easy: 4, medium: 3, hard: 3 } },
      resultsPublished: true,
      graceSec: 30,
      isPublished: true,
      seed: "done-seed-42",
      seedCommitment: sha256("done-seed-42"),
      seedRevealed: true,
      passPercent: 40,
      createdAt: iso(-60 * 24 * 10),
    },
  ];

  const examQuestions = questions
    .filter((q) => q.type !== "WRITTEN")
    .map((q, i) => ({ examId: "exam_live", questionId: q.id, marks: q.marks, order: i }));

  const enrollments = users
    .filter((u) => u.role === "CANDIDATE")
    .flatMap((u) => [
      { id: uid("enr"), examId: "exam_live", candidateId: u.id, status: "ENROLLED" as const, createdAt: iso(-1000) },
      { id: uid("enr"), examId: "exam_done", candidateId: u.id, status: "ENROLLED" as const, createdAt: iso(-10000) },
      ...(u.id === "usr_student"
        ? [{ id: uid("enr"), examId: "exam_upcoming", candidateId: u.id, status: "ENROLLED" as const, createdAt: iso(-1000) }]
        : []),
    ]);

  const completedSnapshot = questions
    .filter((q) => q.categoryId === "cat_biology" && q.type === "SINGLE")
    .slice(0, 10)
    .map((q, i) => ({
      questionId: q.id,
      text: q.text,
      type: q.type,
      difficulty: q.difficulty,
      marks: q.marks,
      negativeMarking: q.negativeMarking,
      explanation: q.explanation,
      categoryId: q.categoryId,
      options: q.options.map((o) => ({ ...o })),
      order: i,
    }));
  let completedPrevHash = GENESIS;
  const completedAnswers = completedSnapshot.map((q, i) => {
    const savedAt = iso(-60 * 24 * 8 + i);
    const selected = [q.options.find((o) => o.isCorrect)!.id];
    const seq = i + 1;
    const prevHash = completedPrevHash;
    const hash = recordHash(prevHash, {
      seq,
      kind: "ANSWER",
      attemptId: "att_demo_done",
      at: savedAt,
      questionId: q.questionId,
      selected,
      text: "",
      marked: false,
      clientSeq: seq,
    });
    completedPrevHash = hash;
    return {
      attemptId: "att_demo_done",
      questionId: q.questionId,
      selected,
      text: "",
      marked: false,
      savedAt,
      clientSeq: seq,
      seq,
      awarded: q.marks,
      feedback: "Correct",
      prevHash,
      hash,
    };
  });

  const attempts = [
    {
      id: "att_demo_done",
      examId: "exam_done",
      candidateId: "usr_student",
      isSandbox: false,
      startedAt: iso(-60 * 24 * 8),
      deadlineAt: iso(-60 * 24 * 8 + 40),
      submittedAt: iso(-60 * 24 * 8 + 22),
      status: "GRADED" as const,
      score: 20,
      balanceScore: 2,
      verifyCode: "VERIFY-DEMO-20",
      seed: "done-seed-42",
      paperSnapshot: completedSnapshot,
      lastHash: completedAnswers.at(-1)?.hash ?? GENESIS,
      chainSeq: completedAnswers.length,
      acknowledgedPolicy: true,
      fullscreenExits: 0,
      tabBlurs: 1,
      pasteCount: 0,
      resumedCount: 0,
    },
  ];

  return {
    users,
    categories,
    questions,
    exams,
    examQuestions,
    enrollments,
    attempts,
    answers: completedAnswers,
    events: [],
    receipts: completedAnswers.map((a) =>
      signReceipt({
        attemptId: a.attemptId,
        questionId: a.questionId,
        answerHash: a.hash,
        clientSeq: a.clientSeq,
        serverTime: a.savedAt,
      }),
    ),
    announcements: [
      {
        id: uid("ann"),
        examId: "exam_live",
        message: "Welcome. The server clock is authoritative — reconnecting will not add time.",
        at: iso(-8),
        authorId: "usr_examiner",
      },
    ],
    disputes: [],
    auditLogs: [
      {
        id: uid("audit"),
        actorId: "usr_examiner",
        action: "PUBLISH_EXAM",
        entity: "Exam",
        entityId: "exam_live",
        at: iso(-20),
      },
    ],
    scratchpads: [],
    lockEvents: [],
    unlockCodes: [],
  };
}
