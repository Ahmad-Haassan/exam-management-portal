import type { DB } from "@/lib/shared/types";
import * as mock from "./db-mock";
import * as supabase from "./db-supabase";

/**
 * Single persistence facade used by every route handler.
 *
 * Mock mode is the default: no keys, file-backed JSON. Set MOCK_MODE=false and
 * provide the server-side Supabase env vars to switch without touching routes.
 */
export function isSupabaseMode(): boolean {
  return (process.env.MOCK_MODE ?? "true").toLowerCase() === "false";
}

const adapter = () => (isSupabaseMode() ? supabase : mock);

/** Read-only copy. Mutate only inside writeDB. */
export async function readDB(): Promise<DB> {
  return adapter().readDB();
}

/** Serialized mutation with automatic persistence. */
export async function writeDB<T>(fn: (db: DB) => T | Promise<T>): Promise<T> {
  return adapter().writeDB(fn);
}

export async function resetDB(): Promise<DB> {
  return adapter().resetDB();
}

export const dbPath = mock.dbPath;
