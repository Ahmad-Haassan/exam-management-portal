"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ShieldCheck } from "lucide-react";
import { Badge, Card, Table } from "@/components/ui";
import { api } from "@/lib/client/api";
import type { ExamSummary } from "@/lib/shared/types";

export default function VerifyIndex() {
  const exams = useQuery({ queryKey: ["exams"], queryFn: () => api<{ exams: ExamSummary[] }>("/api/exams") });
  return (
    <div className="space-y-6">
      <div><h1 className="font-serif text-3xl font-bold">Integrity audit</h1><p className="mt-1 text-sm text-ink-muted">Pick an exam to inspect its published seed and attempt chains.</p></div>
      <Card className="p-5">
        <Table headers={["Exam", "Status", "Attempts", "Audit"]}>
          {(exams.data?.exams ?? []).map((exam) => (
            <tr key={exam.id}>
              <td className="px-3 py-3 text-sm font-medium">{exam.title}</td>
              <td className="px-3 py-3"><Badge tone={exam.status === "ONGOING" ? "green" : "neutral"}>{exam.status.toLowerCase()}</Badge></td>
              <td className="px-3 py-3 text-sm">{exam.attempts}</td>
              <td className="px-3 py-3"><Link href={`/verify/exam/${exam.id}`} className="link inline-flex items-center gap-1 text-sm font-semibold"><ShieldCheck size={14} /> Open audit</Link></td>
            </tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}
