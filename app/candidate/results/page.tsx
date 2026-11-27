"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Award, Download, FileCheck2, Receipt, ShieldCheck } from "lucide-react";
import { Badge, Button, Card, EmptyState, Modal, Table } from "@/components/ui";
import { api, post } from "@/lib/client/api";
import { toast } from "sonner";
import * as React from "react";

type ResultRow = {
  id: string;
  examId: string;
  exam: { title: string; resultsPublished: boolean } | null;
  status: string;
  score?: number;
  totalMarks: number;
  submittedAt: string;
  verifyCode: string;
};

type ReceiptRow = {
  id: string;
  questionId: string;
  clientSeq: number;
  answerHash: string;
  serverTime: string;
  sig: string;
};

export default function ResultsPage() {
  const results = useQuery({ queryKey: ["my-results"], queryFn: () => api<{ attempts: ResultRow[] }>("/api/candidate/attempts") });
  const [receiptsFor, setReceiptsFor] = React.useState<string | null>(null);
  const receipts = useQuery({
    queryKey: ["receipts", receiptsFor],
    enabled: !!receiptsFor,
    queryFn: () => api<{ receipts: ReceiptRow[] }>(`/api/attempts/${receiptsFor}/receipts`),
  });
  const [disputeFor, setDisputeFor] = React.useState<ResultRow | null>(null);
  const [reason, setReason] = React.useState("");
  const [type, setType] = React.useState<"GRADING" | "AMBIGUOUS" | "TECHNICAL">("GRADING");

  return (
    <div className="space-y-6">
      <div><h1 className="font-serif text-3xl font-bold">Results & receipts</h1><p className="mt-1 text-sm text-ink-muted">Only results published by your examiner are visible to you.</p></div>
      <Card className="p-5">
        {(results.data?.attempts.length ?? 0) === 0 && !results.isLoading && <EmptyState title="No submitted exams yet" hint="Once you submit an exam, your result and signed receipts will appear here." />}
        <Table headers={["Exam", "Submitted", "Status", "Score", "Actions"]}>
          {(results.data?.attempts ?? []).map((row) => (
            <tr key={row.id}>
              <td className="px-3 py-3"><p className="text-sm font-medium">{row.exam?.title ?? "Exam"}</p><p className="font-mono text-[10px] text-ink-muted">{row.verifyCode}</p></td>
              <td className="px-3 py-3 text-xs text-ink-muted">{new Date(row.submittedAt).toLocaleString()}</td>
              <td className="px-3 py-3"><Badge tone={row.status === "GRADED" ? "green" : "amber"}>{row.status.toLowerCase()}</Badge></td>
              <td className="px-3 py-3 text-sm font-semibold">{row.score !== undefined ? `${row.score}/${row.totalMarks}` : "Awaiting publication"}</td>
              <td className="px-3 py-3">
                <div className="flex flex-wrap gap-1">
                  <Button size="sm" variant="ghost" onClick={() => setReceiptsFor(row.id)}><Receipt size={14} /> Receipts</Button>
                  {row.score !== undefined && <Link href={`/api/reports/result/${row.id}`}><Button size="sm" variant="ghost"><Download size={14} /> PDF</Button></Link>}
                  <Button size="sm" variant="ghost" onClick={() => setDisputeFor(row)}>Dispute</Button>
                </div>
              </td>
            </tr>
          ))}
        </Table>
      </Card>

      <div className="flex items-center gap-2 rounded-xl bg-teal/5 p-4 text-sm text-teal">
        <ShieldCheck size={17} /> Every answer save produced a signed receipt. Open a result&apos;s verification page to see the chain status.
      </div>

      <Modal open={!!receiptsFor} onClose={() => setReceiptsFor(null)} title="Signed receipts" wide>
        <Table headers={["Seq", "Question", "Answer hash", "Server time", "Signature"]}>
          {(receipts.data?.receipts ?? []).map((r) => (
            <tr key={r.id}>
              <td className="px-2 py-2 text-xs">{r.clientSeq}</td>
              <td className="px-2 py-2 font-mono text-[10px]">{r.questionId}</td>
              <td className="px-2 py-2 font-mono text-[10px]">{r.answerHash.slice(0, 16)}…</td>
              <td className="px-2 py-2 text-[10px] text-ink-muted">{new Date(r.serverTime).toLocaleTimeString()}</td>
              <td className="px-2 py-2 font-mono text-[10px]">{r.sig.slice(0, 12)}…</td>
            </tr>
          ))}
        </Table>
        {receipts.data?.receipts.length === 0 && <p className="py-6 text-center text-sm text-ink-muted">No receipts recorded for this attempt.</p>}
      </Modal>

      <Modal open={!!disputeFor} onClose={() => setDisputeFor(null)} title="Raise a dispute">
        {disputeFor && (
          <div className="space-y-4">
            <div className="rounded-lg bg-ink/[0.03] p-3 text-sm"><p className="font-semibold">{disputeFor.exam?.title}</p><p className="text-xs text-ink-muted">{disputeFor.verifyCode}</p></div>
            <div>
              <label className="label">Type</label>
              <select className="field" value={type} onChange={(e) => setType(e.target.value as typeof type)}>
                <option value="GRADING">Grading</option><option value="AMBIGUOUS">Ambiguous question</option><option value="TECHNICAL">Technical issue</option>
              </select>
            </div>
            <div><label className="label">Reason</label><textarea className="field min-h-28" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Explain what you believe is wrong…" /></div>
            <Button variant="teal" className="w-full" disabled={reason.trim().length < 10} onClick={async () => {
              try {
                await post("/api/disputes", { type, reason });
                toast.success("Dispute submitted"); setDisputeFor(null); setReason("");
              } catch (error) { toast.error(error instanceof Error ? error.message : "Failed"); }
            }}><FileCheck2 size={15} /> Submit dispute</Button>
          </div>
        )}
      </Modal>
    </div>
  );
}
