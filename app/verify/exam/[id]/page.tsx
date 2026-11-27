"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, KeyRound, ShieldCheck, XCircle } from "lucide-react";
import { Badge, Button, Card, Skeleton } from "@/components/ui";
import { api } from "@/lib/client/api";

type AuditResult = {
  title: string;
  seedCommitment: string;
  seedRevealed: boolean;
  seed?: string;
  attempts: number;
  receipts: number;
  valid: boolean;
  brokenAttempts: string[];
};

export default function ExamAuditPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const [data, setData] = React.useState<AuditResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    api<AuditResult>(`/api/verify/exam/${id}`).then(setData).catch((e) => setError(e instanceof Error ? e.message : "Not found"));
  }, [id]);

  return (
    <main className="mx-auto min-h-screen max-w-3xl px-4 py-12">
      <div className="mb-6 text-center">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-ink text-white"><ShieldCheck size={24} /></div>
        <h1 className="mt-3 font-serif text-2xl font-bold">Exam integrity audit</h1>
        <p className="text-xs text-ink-muted">Seed commitment, signed receipts and hash-chain status</p>
      </div>
      {error && <Card className="p-8 text-center text-sm text-red-600">{error}</Card>}
      {!data && !error && <Skeleton className="h-64" />}
      {data && (
        <div className="space-y-4">
          <Card className={`p-6 ${data.valid ? "border-teal/30 bg-teal/5" : "border-red-300 bg-red-50"}`}>
            <div className="flex items-center gap-3">
              {data.valid ? <CheckCircle2 className="text-teal" size={26} /> : <XCircle className="text-red-600" size={26} />}
              <div><p className="font-semibold">{data.valid ? "All chains intact" : "Chain integrity compromised"}</p><p className="text-xs text-ink-muted">{data.title}</p></div>
              <Badge className="ml-auto" tone={data.valid ? "green" : "red"}>{data.valid ? "PASS" : "FAIL"}</Badge>
            </div>
          </Card>
          <div className="grid gap-3 sm:grid-cols-3">
            <Card className="p-4"><p className="text-xs text-ink-muted">Attempts</p><p className="mt-1 text-2xl font-bold">{data.attempts}</p></Card>
            <Card className="p-4"><p className="text-xs text-ink-muted">Signed receipts</p><p className="mt-1 text-2xl font-bold">{data.receipts}</p></Card>
            <Card className="p-4"><p className="text-xs text-ink-muted">Seed revealed</p><p className="mt-1 text-sm font-semibold">{data.seedRevealed ? "Yes" : "Not yet"}</p></Card>
          </div>
          <Card className="p-5">
            <div className="mb-2 flex items-center gap-2"><KeyRound size={16} className="text-teal" /><p className="text-sm font-semibold">Seed commitment</p></div>
            <p className="break-all font-mono text-[11px] text-ink-soft">{data.seedCommitment}</p>
            {data.seed && <><p className="mt-3 text-xs text-ink-muted">Revealed seed</p><p className="break-all font-mono text-[11px] text-ink-soft">{data.seed}</p></>}
          </Card>
          {data.brokenAttempts.length > 0 && (
            <Card className="p-5">
              <p className="mb-2 text-sm font-semibold text-red-600">Broken attempts</p>
              <div className="flex flex-wrap gap-2">{data.brokenAttempts.map((a) => <Badge key={a} tone="red">{a}</Badge>)}</div>
            </Card>
          )}
          <Link href="/"><Button variant="outline">Back to home</Button></Link>
        </div>
      )}
    </main>
  );
}
