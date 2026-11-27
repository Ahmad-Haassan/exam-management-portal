"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { motion } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";
import { CheckCircle2, ShieldCheck, XCircle } from "lucide-react";
import { PageTransition } from "@/components/Motion";
import { Badge, Card, Skeleton } from "@/components/ui";
import { api } from "@/lib/client/api";

type VerifyResult = {
  examTitle: string;
  candidate: string;
  band: string;
  issuedAt: string;
  valid: boolean;
  recordCount: number;
};

export default function VerifyPage() {
  const params = useParams<{ code: string }>();
  const code = params.code;
  const [data, setData] = React.useState<VerifyResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    api<VerifyResult>(`/api/verify/${code}`).then(setData).catch((e) => setError(e instanceof Error ? e.message : "Not found"));
  }, [code]);

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg">
        <div className="mb-5 text-center">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-ink text-white"><ShieldCheck size={24} /></div>
          <h1 className="mt-3 font-serif text-2xl font-bold">Result verification</h1>
          <p className="text-xs text-ink-muted">Minimal public record · no private data</p>
        </div>
        {error && <Card className="p-8 text-center text-sm text-red-600">{error}</Card>}
        {!data && !error && <Skeleton className="h-72" />}
        {data && (
          <PageTransition>
            <Card className="p-8 text-center">
              <motion.div
                initial={{ scale: 0.65, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 320, damping: 22, delay: 0.08 }}
                className={`mx-auto grid h-14 w-14 place-items-center rounded-full ${data.valid ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"}`}
              >
                {data.valid ? <CheckCircle2 size={28} /> : <XCircle size={28} />}
              </motion.div>
              <h2 className="mt-4 font-serif text-xl font-bold">{data.examTitle}</h2>
              <p className="mt-1 text-sm text-ink-muted">Candidate: <strong className="text-ink">{data.candidate}</strong></p>
              <div className="mt-5 rounded-xl bg-ink/[0.03] p-4">
                <p className="text-xs uppercase tracking-wider text-ink-muted">Score band</p>
                <p className="mt-1 font-serif text-2xl font-bold">{data.band}</p>
              </div>
              <div className="mt-4 flex justify-center gap-2">
                <Badge tone={data.valid ? "green" : "red"}>{data.valid ? "Chain intact" : "Chain broken"}</Badge>
                <Badge tone="neutral">{data.recordCount} records</Badge>
              </div>
              <p className="mt-4 text-[11px] text-ink-muted">Issued {new Date(data.issuedAt).toLocaleString()}</p>
              <div className="mx-auto mt-5 w-fit rounded-xl bg-white p-3"><QRCodeSVG value={`/verify/${code}`} size={116} /></div>
            </Card>
          </PageTransition>
        )}
      </div>
    </main>
  );
}
