"use client";

import { createStore, del, get, set } from "idb-keyval";

export type QueuedAnswer = {
  attemptId: string;
  questionId: string;
  selected: string[];
  text: string;
  marked: boolean;
  clientSeq: number;
  savedAt: string;
};

export type OfflineReceipt = {
  id: string;
  attemptId: string;
  questionId: string;
  clientSeq: number;
  answerHash: string;
  serverTime: string;
  sig: string;
};

const store = createStore("secure-exam", "offline-queue");
let flushing = false;

const qkey = (attemptId: string) => `queue:${attemptId}`;
const rkey = (attemptId: string) => `receipts:${attemptId}`;
const skey = (attemptId: string) => `scratch:${attemptId}`;

export async function getQueue(attemptId: string): Promise<QueuedAnswer[]> {
  return (await get<QueuedAnswer[]>(qkey(attemptId), store)) ?? [];
}

export async function queueAnswer(answer: QueuedAnswer) {
  const queue = await getQueue(answer.attemptId);
  const next = queue.filter((a) => a.questionId !== answer.questionId);
  next.push(answer);
  await set(qkey(answer.attemptId), next, store);
}

export async function clearQueued(attemptId: string, clientSeqs: number[]) {
  const queue = await getQueue(attemptId);
  await set(qkey(attemptId), queue.filter((a) => !clientSeqs.includes(a.clientSeq)), store);
}

export async function getOfflineReceipts(attemptId: string): Promise<OfflineReceipt[]> {
  return (await get<OfflineReceipt[]>(rkey(attemptId), store)) ?? [];
}

export async function saveOfflineReceipts(attemptId: string, receipts: OfflineReceipt[]) {
  const existing = await getOfflineReceipts(attemptId);
  const merged = [...existing, ...receipts].filter(
    (r, i, arr) => arr.findIndex((x) => x.id === r.id) === i,
  );
  await set(rkey(attemptId), merged, store);
}

export async function getOfflineScratch(attemptId: string) {
  return get<{ content: string; strokes: unknown[] }>(skey(attemptId), store);
}

export async function saveOfflineScratch(attemptId: string, content: string, strokes: unknown[]) {
  await set(skey(attemptId), { content, strokes }, store);
}

export async function flushQueue(
  attemptId: string,
  send: (answers: QueuedAnswer[]) => Promise<OfflineReceipt[]>,
): Promise<number> {
  if (flushing) return 0;
  flushing = true;
  try {
    const queue = await getQueue(attemptId);
    if (!queue.length) return 0;
    const latest = new Map<string, QueuedAnswer>();
    for (const a of queue) latest.set(a.questionId, a);
    const answers = [...latest.values()];
    const receipts = await send(answers);
    await saveOfflineReceipts(attemptId, receipts);
    await clearQueued(attemptId, answers.map((a) => a.clientSeq));
    return answers.length;
  } finally {
    flushing = false;
  }
}

export const hasOfflineQueue = async (attemptId: string) => (await getQueue(attemptId)).length;
