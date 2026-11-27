import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { DB } from "@/lib/shared/types";
import { makeSeed } from "./seed";

const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const DB_PATH = isServerless
  ? path.join(os.tmpdir(), "secure-exam-system", "db.json")
  : path.join(process.cwd(), ".data", "db.json");

type Store = {
  data: DB | null;
  lock: Promise<unknown>;
};

const globalStore = globalThis as unknown as { __examStore?: Store };
const store: Store = globalStore.__examStore ?? { data: null, lock: Promise.resolve() };
globalStore.__examStore = store;

async function load(): Promise<DB> {
  if (store.data) return store.data;
  try {
    const raw = await fs.readFile(DB_PATH, "utf8");
    store.data = JSON.parse(raw) as DB;
  } catch {
    store.data = makeSeed();
    await persist(store.data);
  }
  return store.data;
}

async function persist(data: DB) {
  try {
    await fs.mkdir(path.dirname(DB_PATH), { recursive: true });
    await fs.writeFile(DB_PATH, JSON.stringify(data, null, 2), "utf8");
  } catch (err) {
    // On read-only serverless filesystems, fall back to the in-memory store.
    console.warn("Mock DB persist skipped:", err instanceof Error ? err.message : err);
  }
}

/** Read-only copy. Mutate only inside writeDB. */
export async function readDB(): Promise<DB> {
  const db = await load();
  return structuredClone(db);
}

/** Serialized mutation with automatic persistence. */
export async function writeDB<T>(fn: (db: DB) => T | Promise<T>): Promise<T> {
  const run = async () => {
    const db = await load();
    const result = await fn(db);
    await persist(db);
    return result;
  };
  const next = store.lock.then(run, run);
  store.lock = next.catch(() => undefined);
  return next;
}

export async function resetDB(): Promise<DB> {
  return writeDB((db) => {
    const fresh = makeSeed();
    Object.keys(db).forEach((key) => delete (db as unknown as Record<string, unknown>)[key]);
    Object.assign(db, fresh);
    return db;
  });
}

export const dbPath = DB_PATH;
