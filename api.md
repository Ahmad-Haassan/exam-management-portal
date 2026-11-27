# API reference

All routes live under `/api` and run in the Node runtime. JSON bodies are validated with Zod; invalid input returns `400` with `{ "error": "..." }`.

**Auth levels**

| Label | Meaning |
|---|---|
| public | No session needed |
| user | Any authenticated session (`seexam_session` cookie) |
| examiner | `EXAMINER` or `ADMIN` |
| owner | Examiner who owns the exam, or `ADMIN` |
| admin | `ADMIN` only |

A successful response is wrapped by `ok()` as the plain JSON object shown below. `201` is used for creates. Ownership is always re-checked inside the serialized write transaction.

---

## Auth & session

| Method | Route | Auth | Body | Response |
|---|---|---|---|---|
| POST | `/api/auth/register` | public | `{ name, email, password }` | `{ user }` + session cookie. Always creates a `CANDIDATE`. |
| POST | `/api/auth/login` | public | `{ email, password }` | `{ user }` + session cookie. Rate-limited to 6 failures / minute / email. |
| POST | `/api/auth/logout` | user | — | Clears the cookie. |
| GET | `/api/me` | public | — | `{ user: PublicUser \| null }` |
| POST | `/api/me/prefs` | user | `Prefs` | `{ user }` |
| GET | `/api/time` | public | — | `{ now: number }` — authoritative epoch ms used for the exam timer. |

`PublicUser` = `{ id, name, email, role, active, prefs, mfaEnabled?, createdAt }`. No password hash is ever returned.

---

## Exams

| Method | Route | Auth | Body / query | Response |
|---|---|---|---|---|
| GET | `/api/exams` | user | `?scope=all` (non-candidates only) | `{ exams: ExamSummary[] }`. Candidates see published exams they are enrolled in unless `scope=all`. |
| POST | `/api/exams` | examiner | `examSchema` | `{ exam }` (`201`). Generates a seed + SHA-256 commitment and attaches questions. |
| GET | `/api/exams/:id` | user | — | `{ exam, questions, publicPaper?, announcements, myAttempt? }`. Candidate responses strip option correctness and hide the seed until reveal. |
| PATCH | `/api/exams/:id` | owner | partial `examSchema` | `{ exam }` |
| DELETE | `/api/exams/:id` | owner | — | `{ ok: true }`. Also removes enrollments and attachments. |
| POST | `/api/exams/:id/publish` | owner | — | `{ exam }`. Requires at least one attached question. |
| POST | `/api/exams/:id/results` | owner | `{ published: boolean }` | `{ resultsPublished }` |
| POST | `/api/exams/:id/reveal` | owner | — | `{ seedRevealed, seed, seedCommitment }` — publishes the committed seed only after the window closes and all attempts finish; idempotent and audited |
| GET | `/api/exams/:id/enroll` | examiner | — | `{ enrollments }` with embedded `user` |
| POST | `/api/exams/:id/enroll` | owner | `{ emails: string[] }` (max 500) | `{ added, skipped }`. Unknown emails create candidate accounts with password `student123`. |
| GET/POST | `/api/exams/:id/questions` | examiner | `POST { questionIds, marks? }` | list / `{ ok: true }` |
| GET | `/api/exams/:id/attempts` | user | — | `{ attempt }` — the caller's non-sandbox attempt (or `null`) |
| POST | `/api/exams/:id/attempts` | candidate | — | full attempt payload (`201`). Checks window + enrollment; idempotent per exam/candidate. |
| GET | `/api/exams/:id/monitor` | examiner | — | `{ attempts: MonitorRow[] }` — progress, flag counts, last 8 events |
| GET | `/api/exams/:id/analytics` | examiner | `?sandbox=1` to include sandbox | `{ analytics }` — distribution, average, pass rate, per-question stats |
| GET | `/api/exams/:id/fairness` | examiner | — | `{ report }` — papers sampled, difficulty spread, within-tolerance count |
| GET/POST | `/api/exams/:id/announcements` | examiner (POST) | `{ message }` | announcements list / created announcement |
| GET | `/api/exams/:id/disputes` | examiner | — | `{ disputes }` |
| POST | `/api/exams/:id/sandbox` | examiner | — | `{ attemptId }` — starts a dry-run attempt excluded from statistics |

`examSchema` = `{ title, instructions, startAt, endAt, durationMin, shuffleQuestions, shuffleOptions, blueprint, graceSec, passPercent, questionIds[] }`.

---

## Attempts

| Method | Route | Auth | Body | Response |
|---|---|---|---|---|
| GET | `/api/attempts/:id` | owner or examiner | — | `{ attempt, questions, answers, events }`. Candidate view strips answer keys, scores and examiner-only events. |
| POST | `/api/attempts/:id/answers` | attempt owner | single answer or `{ answers: [...] }` | `{ receipts, serverTime, savedCount }` |
| POST | `/api/attempts/:id/events` | attempt owner | `{ type, meta }` | `{ event }` (`201`) |
| POST | `/api/attempts/:id/resume` | attempt owner | — | `{ deadlineAt, serverNow, resumedCount }` — logs a `LOCK/RESUME` chain record; never changes the deadline. |
| POST | `/api/attempts/:id/submit` | attempt owner | — | `{ attemptId, status, score, alreadySubmitted }` — idempotent; late submissions become `EXPIRED`. |
| GET | `/api/attempts/:id/receipts` | attempt owner | — | `{ receipts }` sorted by `clientSeq` |
| GET/POST | `/api/attempts/:id/scratchpad` | attempt owner | `{ content, strokes }` | `{ scratchpad }` / `{ ok: true }` |
| POST | `/api/attempts/:id/incident` | examiner | `{ message }` | created incident (also appended to the chain) |
| GET/POST | `/api/attempts/:id/grade` | examiner | `{ questionId, awarded, feedback }` | `{ pending, written }` / `{ status, score }` |
| GET | `/api/attempts/:id/unlock-code` | examiner | — | `{ codes }` with hashes removed |
| POST | `/api/attempts/:id/unlock-code` | owner examiner | — | `{ code, expiresAt }` (`201`) — 6 digits, valid 2 minutes |
| POST | `/api/attempts/:id/unlock` | attempt owner | `{ code: 6 digits }` | `{ unlocked: true }` — single use, chain-logged |

**Answer sync contract.** A single answer is `{ questionId, selected[], text, marked, clientSeq, savedAt }`; a batch wraps these in `{ answers: [...] }`. The server:

1. rejects answers after `deadlineAt + graceSec`,
2. applies only changes with a strictly greater `clientSeq` (idempotent replay),
3. appends `ANSWER` to the attempt hash chain,
4. returns one HMAC-signed receipt per newly stored answer.

The answer chain record order is `{ seq, kind: "ANSWER", attemptId, at, questionId, selected, text, marked, clientSeq }`. Event records use `{ type, meta }` in the payload.

`eventSchema.type` accepts `TAB_BLUR`, `TAB_FOCUS`, `FULLSCREEN_EXIT`, `FULLSCREEN_ENTER`, `PASTE`, `DISCONNECT`, `RECONNECT`, `SAVE`, `LOCK`, `VIOLATION`, `UNLOCK`, `RESUME`, `EMERGENCY_UNLOCK`, `INCIDENT`. These are **soft indicators**, never automatic failures.

Candidate results (own, non-sandbox, graded) are listed by `GET /api/candidate/attempts`; scores are omitted until the examiner publishes results.

---

## Question bank & import

| Method | Route | Auth | Body / query | Response |
|---|---|---|---|---|
| GET | `/api/questions` | examiner | `?category&difficulty&type&search` | `{ questions }` owned by caller (all for admin) |
| POST | `/api/questions` | examiner | `questionSchema` | `{ question }` (`201`) |
| GET/PATCH/DELETE | `/api/questions/:id` | examiner / owner | partial `questionSchema` | `{ question }` / `{ ok: true }` |
| GET | `/api/categories` | user | — | `{ categories }` |
| POST | `/api/import` | examiner | `{ kind: "questions" \| "candidates", rows }` (max 1000) | `{ imported, failed, errors: [{ row, message }] }` |

Question CSV columns: `text, type, difficulty, marks, categoryId, options, explanation`. Separate options with `|` and prefix the correct one with `*`. Candidate CSV columns: `name, email`.

---

## Disputes

| Method | Route | Auth | Body | Response |
|---|---|---|---|---|
| GET | `/api/disputes` | user | `?scope=all` (non-candidates) | `{ disputes }` |
| POST | `/api/disputes` | user | `{ questionId?, type, reason }` | `{ dispute }` (`201`) |
| GET | `/api/disputes/:id` | examiner | — | `{ dispute, question, answer, events, attempt }` — evidence timeline |
| POST | `/api/disputes/:id` | owner examiner | `{ action, resolution, manualScore? }` | `{ dispute, changed, scoreBefore, scoreAfter }` |

`type` = `GRADING | AMBIGUOUS | TECHNICAL`. `action` = `REJECT | REGRADE | AMBIGUOUS | TECHNICAL`. `AMBIGUOUS` re-scores **every** candidate who answered that question in the exam; `TECHNICAL` applies a manual score with an audit entry.

---

## Verification & reports

| Method | Route | Auth | Response |
|---|---|---|---|
| GET | `/api/verify/:code` | public | `{ examTitle, candidate, band, issuedAt, valid, recordCount }` — masked name only, no score or email |
| GET | `/api/verify/exam/:id` | public | `{ examId, title, seedCommitment, seedRevealed, seed?, attempts, receipts, valid, brokenAttempts }` |
| GET | `/api/reports/result/:attemptId` | attempt owner or examiner | PDF (`application/pdf`) with score band + QR code |
| GET | `/api/reports/exam/:id` | examiner | PDF exam report with distribution and question stats |

Reveal is controlled server-side by `POST /api/exams/:id/reveal`; the raw seed is not exposed to candidates before reveal. The examiner integrity tab exposes the action once the exam ends.

---

## Admin & demo utilities

| Method | Route | Auth | Body | Response |
|---|---|---|---|---|
| GET/POST/PATCH/DELETE | `/api/admin/users` | admin | `{ name, email, role, password }` / `{ id, role?, active?, mfaEnabled? }` / `?id=` | `{ users }` / `{ user }` / `{ ok: true }` |
| GET | `/api/admin/audit` | admin | — | `{ logs }` — actor, action, entity, before/after, timestamp |
| GET | `/api/examiner/candidates` | examiner | — | `{ users }` — candidate-only public users |
| POST | `/api/demo/reset` | admin | — | `{ reset: true }` — restores seeded data |
| POST | `/api/demo/tamper/:attemptId` | examiner | — | `{ tampered: true, questionId }` — edits a stored answer so verification turns red (logged in audit) |

---

## Error contract

`ApiError(status, message)` produces `{ "error": message }`. Common statuses:

- `400` validation failure, deadline passed, invalid unlock code
- `401` bad credentials or missing/invalid session
- `403` wrong role, not enrolled, or not your exam/attempt
- `404` resource not found
- `409` duplicate email, duplicate open dispute
- `429` login rate limit

Every mutation writes an audit record via `pushAudit(db, actor, action, entity, entityId, before, after)`.
