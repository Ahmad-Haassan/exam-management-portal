import type { DB, Receipt } from "@/lib/shared/types";
import { hmac, now, sha256, uid } from "./utils";

export const GENESIS = sha256("SECURE-EXAM-GENESIS-v1");

export function recordHash(prevHash: string, payload: unknown) {
  return sha256(`${prevHash}|${JSON.stringify(payload)}`);
}

type RecordKind = "ANSWER" | "EVENT" | "LOCK";

/** Appends to the per-attempt hash chain. Caller must be inside writeDB. */
export function appendChain(
  db: DB,
  attemptId: string,
  kind: RecordKind,
  payload: Record<string, unknown>,
) {
  const attempt = db.attempts.find((a) => a.id === attemptId);
  if (!attempt) throw new Error("Attempt not found");
  const seq = attempt.chainSeq + 1;
  const prevHash = attempt.lastHash || GENESIS;
  const body = { seq, kind, attemptId, at: now(), ...payload };
  const hash = recordHash(prevHash, body);
  attempt.chainSeq = seq;
  attempt.lastHash = hash;
  return { seq, prevHash, hash, at: body.at };
}

export function signReceipt(input: Omit<Receipt, "id" | "sig">) {
  const sig = hmac(
    `${input.attemptId}|${input.questionId}|${input.clientSeq}|${input.answerHash}|${input.serverTime}`,
  );
  return { ...input, id: uid("rcpt"), sig } as Receipt;
}

export interface VerifyRecord {
  seq: number;
  kind: RecordKind;
  at: string;
  type?: string;
  questionId?: string;
  hash: string;
  prevHash: string;
  expected: string;
  valid: boolean;
  detail: string;
}

export function verifyAttemptChain(db: DB, attemptId: string) {
  const attempt = db.attempts.find((a) => a.id === attemptId);
  if (!attempt) return null;

  const items: Array<{
    seq: number;
    kind: RecordKind;
    at: string;
    prevHash: string;
    hash: string;
    type?: string;
    questionId?: string;
    detail: string;
    payload: Record<string, unknown>;
  }> = [];

  for (const a of db.answers.filter((x) => x.attemptId === attemptId)) {
    items.push({
      seq: a.seq,
      kind: "ANSWER",
      at: a.savedAt,
      prevHash: a.prevHash,
      hash: a.hash,
      questionId: a.questionId,
      detail: `Answer · seq ${a.clientSeq}`,
      payload: {
        seq: a.seq,
        kind: "ANSWER",
        attemptId,
        at: a.savedAt,
        questionId: a.questionId,
        selected: a.selected,
        text: a.text,
        marked: a.marked,
        clientSeq: a.clientSeq,
      },
    });
  }
  for (const e of db.events.filter((x) => x.attemptId === attemptId)) {
    items.push({
      seq: e.seq,
      kind: "EVENT",
      at: e.at,
      prevHash: e.prevHash,
      hash: e.hash,
      type: e.type,
      detail: `Event · ${e.type}`,
      payload: {
        seq: e.seq,
        kind: "EVENT",
        attemptId,
        at: e.at,
        type: e.type,
        meta: e.meta,
      },
    });
  }
  for (const l of db.lockEvents.filter((x) => x.attemptId === attemptId)) {
    items.push({
      seq: l.seq,
      kind: "LOCK",
      at: l.at,
      prevHash: l.prevHash,
      hash: l.hash,
      type: l.type,
      detail: `Lock · ${l.type}`,
      payload: {
        seq: l.seq,
        kind: "LOCK",
        attemptId,
        at: l.at,
        type: l.type,
        actorId: l.actorId,
      },
    });
  }

  items.sort((a, b) => a.seq - b.seq || a.at.localeCompare(b.at));
  let expectedPrev = GENESIS;
  const records: VerifyRecord[] = items.map((item) => {
    const expected = recordHash(item.prevHash, item.payload);
    const hashOk = expected === item.hash;
    const linkOk = item.prevHash === expectedPrev;
    const valid = hashOk && linkOk;
    expectedPrev = item.hash;
    return {
      seq: item.seq,
      kind: item.kind,
      at: item.at,
      type: item.type,
      questionId: item.questionId,
      hash: item.hash,
      prevHash: item.prevHash,
      expected,
      valid,
      detail: item.detail,
    };
  });

  const receiptsValid = db.receipts
    .filter((r) => r.attemptId === attemptId)
    .every((r) =>
      safeHmacReceipt(r) === r.sig,
    );

  const brokenAt = records.find((r) => !r.valid)?.seq ?? null;
  return {
    attemptId,
    valid: brokenAt === null && receiptsValid,
    brokenAt,
    receiptsValid,
    records,
    receiptCount: db.receipts.filter((r) => r.attemptId === attemptId).length,
    finalHash: attempt.lastHash,
  };
}

function safeHmacReceipt(r: Receipt) {
  return hmac(
    `${r.attemptId}|${r.questionId}|${r.clientSeq}|${r.answerHash}|${r.serverTime}`,
  );
}
