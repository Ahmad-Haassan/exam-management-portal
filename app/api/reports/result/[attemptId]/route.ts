import { requireUser } from "@/lib/server/auth";
import { verifyAttemptChain } from "@/lib/server/chain";
import { readDB } from "@/lib/server/db";
import { routeParams } from "@/lib/server/http";
import { pdfResponse, qrBuffer, withPdf } from "@/lib/server/pdf";
import { ApiError } from "@/lib/server/utils";

export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ attemptId: string }> }) {
  const user = await requireUser();
  const { attemptId } = await routeParams(ctx.params);
  const db = await readDB();
  const attempt = db.attempts.find((a) => a.id === attemptId);
  if (!attempt) throw new ApiError(404, "Attempt not found");
  const exam = db.exams.find((e) => e.id === attempt.examId);
  const isOwner = attempt.candidateId === user.id;
  const isExaminer = exam && (exam.ownerId === user.id || user.role === "ADMIN");
  if (!isOwner && !isExaminer) throw new ApiError(403, "Not your result");
  if (isOwner && !isExaminer && !exam?.resultsPublished) throw new ApiError(403, "Results are not published");
  const verification = verifyAttemptChain(db, attempt.id);
  const origin = new URL(req.url).origin;
  const qr = await qrBuffer(`${origin}/verify/${attempt.verifyCode}`);

  const bytes = await withPdf((doc) => {
    doc.fontSize(20).fillColor("#14213d").text("Result Certificate", { align: "center" });
    doc.moveDown(0.4).fontSize(11).fillColor("#667085").text(exam?.title ?? "Exam", { align: "center" });
    doc.moveDown(1.2).fontSize(12).fillColor("#14213d");
    doc.text(`Candidate: ${db.users.find((u) => u.id === attempt.candidateId)?.name ?? "Candidate"}`);
    doc.text(`Submitted: ${attempt.submittedAt ? new Date(attempt.submittedAt).toLocaleString() : "—"}`);
    doc.text(`Score: ${attempt.score} / ${attempt.paperSnapshot.reduce((s, q) => s + q.marks, 0)}`);
    doc.text(`Integrity chain: ${verification?.valid ? "INTACT" : "BROKEN"}`);
    doc.text(`Verify code: ${attempt.verifyCode}`);
    doc.moveDown(1).fontSize(9).fillColor("#667085");
    doc.text("Verify this result at the address below. Only a score band and a masked name are shown publicly.");
    doc.image(qr, doc.page.width - 48 - 110, doc.page.height - 48 - 110, { width: 110 });
  });
  return pdfResponse(bytes, `result-${attempt.verifyCode}.pdf`);
}
