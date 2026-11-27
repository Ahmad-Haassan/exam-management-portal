# Secure Examination Management System

An examination platform built around one promise: **the exam survives a dropped connection, and every answer can be proven unchanged.**

- **Examiners** create blueprint-balanced papers, enroll candidates, watch live attempts, grade, publish results and resolve disputes with an evidence timeline.
- **Candidates** get a distraction-free workspace with a server-authoritative timer, IndexedDB-first autosave, reconnect sync, signed receipts and a public verification code.

The app currently runs in **mock mode**: no Supabase keys are needed. Data lives in `.data/db.json`, and the full Supabase schema/RLS migration is included for the production swap.

---

## Quick start

```bash
npm install
npm run dev
```

Open <http://localhost:3000>.

### Demo accounts

| Role | Email | Password |
|---|---|---|
| Admin | `admin@exam.demo` | `admin123` |
| Examiner | `examiner@exam.demo` | `examiner123` |
| Candidate | `sana@exam.demo` | `student123` |

Seeded data includes a **live exam** (`exam_live`), an **upcoming exam**, a **completed exam with published results**, a question bank of 30+ questions, enrollments and a completed attempt with a valid hash chain.

Admin → **Reset demo data** restores the seed at any time.

### Scripts

```bash
npm run dev        # development server
npm run build      # production build
npm start          # production server
npm run typecheck  # TypeScript strict check
node scripts/smoke.mjs  # end-to-end API smoke test (needs a running server)
```

---

## Architecture

```
app/
  (pages)                 Next.js App Router pages, role-specific workspaces
  api/**/route.ts         Trusted server logic (route handlers, Node runtime)
components/               Design system, shell, guards, providers
lib/
  shared/                 Zod schemas + shared TypeScript types
  server/                 Mock DB, auth, hash chain, grading, randomization, PDF
  client/                 API wrapper, auth context, IndexedDB queue, network hook
supabase/migrations/      Production SQL schema + Row Level Security
```

Rules that hold across both modes:

- Browser uses only the routes in `app/api` for deadlines, answers, receipts, keys, grading and verification.
- Answer keys are stripped from every candidate response; the paper snapshot is stored server-side only.
- Every mutating route checks **auth → role → ownership** before touching data.
- The server clock is the only source of time. Reconnects never extend a deadline.
- Zod validates request bodies; all mutations are serialized through a file-backed store in mock mode.

---

## Feature map

| Requirement | Where it lives |
|---|---|
| Auth + RBAC, admin user CRUD, MFA flags, audit log | `lib/server/auth.ts`, `/api/admin/*`, `/admin/*` |
| Exam lifecycle DRAFT → PUBLISHED → ONGOING → COMPLETED | `examStatus()`, `/api/exams`, `/examiner/exams` |
| Question bank, filters, CRUD, CSV import | `/examiner/questions`, `papaparse`, `/api/import` |
| Enrollment by email / bulk, candidate dashboard | `/api/exams/[id]/enroll`, `/candidate` |
| Server timer, palette, debounced autosave, resume | `app/candidate/attempts/[id]` |
| Idempotent submit, expiry + grace window | `/api/attempts/[id]/submit`, `lib/server/grading.ts` |
| Live monitoring, announcements, incident timeline | `/api/exams/[id]/monitor`, `announcements`, `incident` |
| Single / multi partial credit / written grading | `lib/server/grading.ts`, `/examiner/attempts/[id]/grade` |
| Results publish toggle, analytics, question stats | `/api/exams/[id]/results`, `analytics` |
| **5.3 Failure resilience** | IndexedDB queue, `clientSeq`, reconnect sync, server-only deadline |
| **5.2 Fair randomization** | Blueprint quotas, seeded re-rolls, fairness report |
| **5.4 Disputes** | Candidate form, examiner evidence timeline, four resolution paths |
| Integrity indicators (not proof) | Fullscreen/tab/paste events, soft lock, emergency unlock codes |
| Verifiable record | Hash chain, HMAC receipts, seed commitment + post-exam reveal, `/verify` pages |
| PDF reports + QR | `pdfkit`, `qrcode`, `qrcode.react` |
| Sandbox, workspace prefs, scratchpad, analytics, import | Respective pages and APIs |

---

## Innovation write-up

**Problem.** In a high-stakes exam, two failures are expensive: a student losing work when the network drops, and an examiner being unable to explain a disputed result.

**Who it affects.** Examiners running 100–500-student exams and candidates on weak connections or low-end devices.

**Solution.**

1. Answers are written to IndexedDB first, signed with a monotonic `clientSeq`, and synced in batches. The server validates against its own deadline — a reconnect never grants extra time.
2. Each paper is drawn from blueprint quotas with a committed seed, then re-rolled until its difficulty balance is near the mean. A published seed commitment allows anyone to regenerate the papers after the exam.
3. Every answer save and integrity event is appended to a per-attempt SHA-256 hash chain. Each sync returns an HMAC-signed receipt. The public verify page shows only an exam title, a masked name, a score band and chain status.
4. Disputes are resolved against an evidence timeline (saves, disconnects, flags, the candidate answer and the key). Indicators are explicitly labelled **indicators, not proof**; no camera or screen data is collected.

**Trade-offs.** A browser cannot truly lock a device; full lockdown needs a kiosk browser (Safe Exam Browser). We chose honest deterrence and verifiability over pretending to prevent cheating. Offline answers can be lost if the device itself fails before reconnecting; the UI makes queue state visible so this is never silent.

---

## Demo script (15 minutes)

1. **1 min** — Problem and user: an examiner who must defend results.
2. **2 min** — Examiner creates an exam with a blueprint, attaches questions, enrolls candidates.
3. **3 min** — Candidate enters: timer, palette, mark-for-review, scratchpad, preferences.
4. **2 min** — Go offline (DevTools), answer, reconnect: queued count clears, receipts appear, timer unchanged.
5. **2 min** — Monitor view: live attempts, tab-blur flag, announcement, incident log.
6. **2 min** — Submit, auto-grade, publish results, analytics + fairness report.
7. **2 min** — Raise a dispute, open the evidence timeline, resolve as ambiguous, see all candidates re-scored.
8. **1 min** — Open the QR-verified PDF and the `/verify/exam/:id` audit; click **Simulate edited row** and watch it turn red.

---

## Test plan

- Candidate cannot open an exam before start / after end, or without enrollment.
- Candidate cannot read another candidate&apos;s attempt or results; examiner routes return 403.
- Refresh mid-exam keeps answers (IndexedDB merge by `clientSeq`) and the server timer.
- Double submit creates one result; late answers past `deadline + grace` are rejected.
- Multi-select partial credit is correct; sandbox attempts are excluded from stats.
- Import with bad rows produces a row-level error table.
- `/verify` leaks no private data; editing a stored row breaks the chain visibly.

`node scripts/smoke.mjs` automates login → start → offline-style batch sync → receipts → verify → submit → grade visibility → PDF → tamper detection.

---

## Swapping in Supabase

1. Create a Supabase project. Note the project URL and the **service-role** key.
2. Apply `supabase/migrations/0001_init.sql` (`supabase db push` or SQL editor). It creates the normalized RLS tables plus a private `app_state` document and the atomic `exam_save_state()` RPC used by the adapter.
3. Copy `.env.example` to `.env.local`, set `MOCK_MODE=false`, and fill `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. **Never prefix the service-role key with `NEXT_PUBLIC_`.**
4. Restart the app. `lib/server/db.ts` now routes every `readDB`/`writeDB`/`resetDB` call through `lib/server/db-supabase.ts`; no route handler changes are needed. The document self-seeds from `makeSeed()` on the first request if `app_state` is empty. Admin → **Reset demo data** repopulates it.
5. All trust logic still runs in route handlers with the service-role key. `app_state` has RLS enabled and **no client policies**, and the normalized tables (including `question_keys` and `attempt_papers`) remain non-readable by clients. The anon key is only needed if you add direct browser reads later.
6. For production, enable email confirmation and MFA for staff; the mock demo disables confirmation. The current session uses a signed HMAC cookie shared by both modes, so swapping the store does not invalidate sessions.

The SQL schema deliberately gives **no client-readable policy** to `question_keys` and `attempt_papers`. Correct answers live only there.

---

## Deployment

**Local / demo (recommended for the hackathon).** Run `npm run build && npm start` and open <http://localhost:3000>. The service worker registers only in this production build; browsers require HTTPS (or localhost) to install it. `GET /api/time` is a simple readiness check.

**Node host with a persistent disk** (VPS, Railway, Render, Fly with a volume). Set `SESSION_SECRET` to a long random value, deploy the repo, run `npm install && npm run build && npm start`, and make the `.data/` directory writable and durable. Keep **one app instance**: the mock store serializes writes inside a single Node process, not across instances. Back up `.data/db.json` before `npm run build` if you want to keep demo state.

**Vercel / serverless.** Do not deploy mock mode there: the filesystem is ephemeral, so `.data/db.json` would reset or throw. First implement the `lib/server/db.ts` Supabase adapter described above, add the Supabase env vars in the Vercel project, then deploy with `npm run build`. Keep the Node runtime for routes that use `pdfkit`/`crypto` (already the default here). Set `SESSION_SECRET` in the project env.

**Analytics (optional).** Set `NEXT_PUBLIC_CLARITY_ID` and/or `NEXT_PUBLIC_GA4_ID` to enable product analytics. They are disabled when unset and the scripts only mount on `/`, `/login`, `/register` and the three role dashboards — never on exam, result, dispute or verification pages. No answers, names, scores or emails are sent.

---

## Notes / limitations

- Mock mode uses a single JSON file with serialized writes. It is for demos, not concurrent production traffic.
- Service worker registration is production-only; offline answering itself does not depend on the service worker.
- Analytics scripts (Clarity/GA4) are disabled unless env vars are set, and must stay off exam pages.
- `pdfkit` and `crypto` require the Node runtime — route handlers are not deployed as Edge functions.
