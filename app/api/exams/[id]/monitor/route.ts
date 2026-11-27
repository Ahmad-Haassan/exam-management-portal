import { requireRole } from "@/lib/server/auth";
import { readDB } from "@/lib/server/db";
import { routeParams } from "@/lib/server/http";
import { ok } from "@/lib/server/utils";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  await requireRole("EXAMINER");
  const { id } = await routeParams(ctx.params);
  const db = await readDB();
  const users = new Map(db.users.map((u) => [u.id, u]));
  const attempts = db.attempts
    .filter((a) => a.examId === id)
    .map((a) => {
      const events = db.events.filter((e) => e.attemptId === a.id);
      const answers = db.answers.filter((x) => x.attemptId === a.id);
      const scratch = db.scratchpads.find((s) => s.attemptId === a.id);
      return {
        id: a.id,
        candidate: users.get(a.candidateId)?.name ?? a.candidateId,
        email: users.get(a.candidateId)?.email ?? "",
        isSandbox: a.isSandbox,
        status: a.status,
        startedAt: a.startedAt,
        deadlineAt: a.deadlineAt,
        submittedAt: a.submittedAt,
        answered: answers.filter((x) => x.selected.length > 0 || x.text).length,
        total: a.paperSnapshot.length,
        flagged: a.tabBlurs + a.fullscreenExits + a.pasteCount,
        tabBlurs: a.tabBlurs,
        fullscreenExits: a.fullscreenExits,
        pasteCount: a.pasteCount,
        lastSeen: events.at(-1)?.at ?? scratch?.updatedAt ?? a.startedAt,
        events: events.slice(-8).reverse(),
        score: a.status === "GRADED" ? a.score : undefined,
      };
    })
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  return ok({ attempts });
}
