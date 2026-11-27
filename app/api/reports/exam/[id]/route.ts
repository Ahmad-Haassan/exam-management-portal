import { requireRole } from "@/lib/server/auth";
import { readDB } from "@/lib/server/db";
import { routeParams } from "@/lib/server/http";
import { examAnalytics } from "@/lib/server/grading";
import { pdfResponse, withPdf, qrBuffer } from "@/lib/server/pdf";
import { fairnessReport } from "@/lib/server/randomization";
import { ApiError } from "@/lib/server/utils";

export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireRole("EXAMINER");
  const { id } = await routeParams(ctx.params);
  const db = await readDB();
  const exam = db.exams.find((e) => e.id === id);
  if (!exam) throw new ApiError(404, "Exam not found");
  if (exam.ownerId !== user.id && user.role !== "ADMIN") throw new ApiError(403, "Not your exam");
  const analytics = examAnalytics(db, id);
  const attached = db.examQuestions.filter((eq) => eq.examId === id);
  const pool = db.questions.filter((q) => q.ownerId === exam.ownerId && attached.some((eq) => eq.questionId === q.id));
  const marks = new Map(attached.map((eq) => [eq.questionId, eq.marks]));
  const fairness = fairnessReport(exam, pool, marks);
  const origin = new URL(req.url).origin;
  const qr = await qrBuffer(`${origin}/verify/exam/${id}`);

  const bytes = await withPdf((doc) => {
    doc.fontSize(20).fillColor("#14213d").text("Exam Summary Report", { align: "center" });
    doc.moveDown(0.4).fontSize(11).fillColor("#667085").text(exam.title, { align: "center" });
    doc.moveDown(1).fontSize(10).fillColor("#14213d");
    doc.text(`Window: ${new Date(exam.startAt).toLocaleString()} – ${new Date(exam.endAt).toLocaleString()}`);
    doc.text(`Duration: ${exam.durationMin} min   Total marks: ${exam.totalMarks}   Grace: ${exam.graceSec}s`);
    doc.moveDown(0.8).fontSize(13).text("Overview");
    doc.fontSize(10);
    doc.text(`Attempts: ${analytics.attempts}   Graded: ${analytics.graded}   Average: ${analytics.average}`);
    doc.text(`Highest: ${analytics.highest}   Lowest: ${analytics.lowest}   Pass rate: ${analytics.passRate}%`);
    doc.moveDown(0.8).fontSize(13).text("Score distribution");
    doc.fontSize(10);
    for (const band of analytics.distribution) doc.text(`${band.band.padEnd(12)} ${"#".repeat(band.count)} (${band.count})`);
    doc.moveDown(0.8).fontSize(13).text("Paper fairness");
    doc.fontSize(10);
    doc.text(`Samples: ${fairness.papers}   Min: ${fairness.min}   Max: ${fairness.max}   Spread: ${fairness.spread}`);
    doc.text(`Within tolerance: ${fairness.withinTolerance}/${fairness.papers}`);
    doc.moveDown(0.8).fontSize(13).text("Question performance");
    doc.fontSize(9);
    for (const q of analytics.questions.slice(0, 24)) {
      doc.text(`${q.text.slice(0, 58)} — ${q.pctCorrect}% correct, ${q.skipRate}% skipped`);
    }
    doc.image(qr, doc.page.width - 48 - 90, doc.page.height - 48 - 90, { width: 90 });
    doc.fontSize(8).fillColor("#667085").text("Scan to audit the published seed and chain", 48, doc.page.height - 60);
  });
  return pdfResponse(bytes, `exam-summary-${id}.pdf`);
}
