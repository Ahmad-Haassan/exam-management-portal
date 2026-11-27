const BASE = process.env.BASE_URL || "http://localhost:3000";

async function waitReady() {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`${BASE}/api/time`);
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("Server did not become ready");
}

let cookie = "";
async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: { ...(options.body ? { "Content-Type": "application/json" } : {}), ...(cookie ? { Cookie: cookie } : {}), ...options.headers },
    redirect: "manual",
  });
  const setCookie = res.headers.get("set-cookie");
  if (setCookie) cookie = setCookie.split(";")[0];
  const type = res.headers.get("content-type") || "";
  const body = type.includes("json") ? await res.json() : await res.text();
  if (!res.ok) throw new Error(`${options.method || "GET"} ${path} → ${res.status}: ${JSON.stringify(body).slice(0, 300)}`);
  return { body, headers: res.headers };
}

const post = (path, body) => request(path, { method: "POST", body: JSON.stringify(body) });

await waitReady();
console.log("✓ server ready");

await post("/api/auth/login", { email: "sana@exam.demo", password: "student123" });
console.log("✓ candidate login");

const { body: examList } = await request("/api/exams");
const live = examList.exams.find((e) => e.id === "exam_live");
if (!live) throw new Error("Live demo exam missing");
console.log("✓ exam list");

const { body: started } = await post(`/api/exams/${live.id}/attempts`);
if (!started.questions.length) throw new Error("No questions in paper");
const stripped = started.questions.every((q) => q.options.every((o) => !("isCorrect" in o)));
if (!stripped) throw new Error("Answer key leaked to client");
console.log(`✓ attempt started with ${started.questions.length} questions, no answer key`);

const savedAt = new Date().toISOString();
const answers = started.questions.slice(0, 2).map((q, i) => ({
  questionId: q.id,
  selected: [q.options[0].id],
  text: "",
  marked: i === 0,
  clientSeq: i + 1,
  savedAt,
}));
const { body: sync } = await post(`/api/attempts/${started.attemptId}/answers`, { answers });
if (sync.receipts.length !== 2) throw new Error("Expected 2 receipts");
console.log("✓ offline-style batch sync with signed receipts");

await post(`/api/attempts/${started.attemptId}/events`, { type: "TAB_BLUR", meta: {} });
const { body: receipts } = await request(`/api/attempts/${started.attemptId}/receipts`);
console.log(`✓ receipts endpoint: ${receipts.receipts.length}`);

const { body: verifyResult } = await request(`/api/verify/${started.verifyCode}`);
if (!verifyResult.valid) throw new Error("Chain invalid before tamper");
console.log("✓ public verify chain intact");

const { body: submit } = await post(`/api/attempts/${started.attemptId}/submit`);
console.log(`✓ submitted, status=${submit.status}, score=${submit.score}`);

const { body: myResults } = await request("/api/candidate/attempts");
if (myResults.attempts[0].score !== undefined) throw new Error("Unpublished score leaked");
console.log("✓ unpublished score hidden from candidate");

await post("/api/auth/logout");
await post("/api/auth/login", { email: "examiner@exam.demo", password: "examiner123" });
await post(`/api/exams/${live.id}/results`, { published: true });
console.log("✓ examiner published results");

cookie = "";
await post("/api/auth/login", { email: "sana@exam.demo", password: "student123" });
const { body: publishedResults } = await request("/api/candidate/attempts");
if (publishedResults.attempts[0].score === undefined) throw new Error("Published score not visible");
console.log(`✓ published score visible: ${publishedResults.attempts[0].score}`);

const report = await request(`/api/reports/result/${started.attemptId}`);
if (!report.headers.get("content-type")?.includes("pdf")) throw new Error("PDF report failed");
console.log("✓ PDF result report generated");

await post("/api/auth/logout");
await post("/api/auth/login", { email: "examiner@exam.demo", password: "examiner123" });
await post(`/api/demo/tamper/${started.attemptId}`);
const { body: audit } = await request(`/api/verify/exam/${live.id}`);
if (audit.valid) throw new Error("Tamper was not detected");
console.log("✓ tamper detected — audit page would show red");

console.log("\nAll smoke checks passed.");
