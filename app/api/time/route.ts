import { ok } from "@/lib/server/utils";

export const dynamic = "force-dynamic";

export async function GET() {
  return ok({ now: Date.now(), iso: new Date().toISOString() });
}
