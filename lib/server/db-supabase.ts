import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { DB } from "@/lib/shared/types";
import { makeSeed } from "./seed";

/**
 * Supabase persistence adapter.
 *
 * It deliberately implements the same tiny contract as the mock store
 * (`readDB` / `writeDB` / `resetDB`), so every route handler and trust rule is
 * identical in both modes. The whole document is kept in a private `app_state`
 * JSONB row guarded by RLS and an atomic advisory-locked RPC. This gives us the
 * same serialized mutation semantics as the mock file without rewriting every
 * route as a per-table SQL transaction. The normalized tables in
 * `supabase/migrations/0001_init.sql` remain available for reporting and RLS
 * demonstrations.
 *
 * The service-role key is server-only; no client code imports this module.
 */

const STATE_ID = "main";

type GlobalWithClient = typeof globalThis & { __examSupabase?: SupabaseClient };
const globalScope = globalThis as GlobalWithClient;

function getClient(): SupabaseClient {
  if (globalScope.__examSupabase) return globalScope.__examSupabase;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error(
      "Supabase mode requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local",
    );
  }
  globalScope.__examSupabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return globalScope.__examSupabase;
}

async function load(): Promise<DB> {
  const { data, error } = await getClient()
    .from("app_state")
    .select("data")
    .eq("id", STATE_ID)
    .maybeSingle();
  if (error) throw new Error(`Supabase read failed: ${error.message}`);
  if (!data?.data) {
    const seeded = makeSeed();
    await save(seeded);
    return structuredClone(seeded);
  }
  return structuredClone(data.data as unknown as DB);
}

async function save(db: DB): Promise<void> {
  const { error } = await getClient().rpc("exam_save_state", { p_data: db });
  if (error) throw new Error(`Supabase write failed: ${error.message}`);
}

/** Read-only copy of the current state. */
export async function readDB(): Promise<DB> {
  return load();
}

/** Serialized mutation with automatic persistence. */
export async function writeDB<T>(fn: (db: DB) => T | Promise<T>): Promise<T> {
  const run = async () => {
    const db = await load();
    const result = await fn(db);
    await save(db);
    return result;
  };
  const next = writeLock.then(run, run);
  writeLock = next.catch(() => undefined);
  return next;
}
let writeLock: Promise<unknown> = Promise.resolve();

export async function resetDB(): Promise<DB> {
  return writeDB((db) => {
    const fresh = makeSeed();
    Object.keys(db).forEach((key) => delete (db as unknown as Record<string, unknown>)[key]);
    Object.assign(db, fresh);
    return db;
  });
}
