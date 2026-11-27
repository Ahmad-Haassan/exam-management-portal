"use client";

import { useQuery } from "@tanstack/react-query";
import { ScrollText } from "lucide-react";
import { Badge, Card, Table } from "@/components/ui";
import { api } from "@/lib/client/api";
import type { Dispute } from "@/lib/shared/types";

export default function DisputesPage() {
  const disputes = useQuery({ queryKey: ["my-disputes"], queryFn: () => api<{ disputes: Dispute[] }>("/api/disputes") });
  const tone = (status: Dispute["status"]) =>
    status === "OPEN" ? "amber" : status === "REJECTED" ? "red" : "green";
  return (
    <div className="space-y-6">
      <div><h1 className="font-serif text-3xl font-bold">My disputes</h1><p className="mt-1 text-sm text-ink-muted">Track the examiner&apos;s decision and reasoning.</p></div>
      <Card className="p-5">
        <div className="mb-4 flex items-center gap-2 text-sm font-semibold"><ScrollText size={17} className="text-teal" /> {disputes.data?.disputes.length ?? 0} disputes</div>
        <Table headers={["Raised", "Type", "Reason", "Status", "Resolution"]}>
          {(disputes.data?.disputes ?? []).map((d) => (
            <tr key={d.id}>
              <td className="px-3 py-3 text-xs text-ink-muted">{new Date(d.createdAt).toLocaleString()}</td>
              <td className="px-3 py-3 text-xs">{d.type.toLowerCase()}</td>
              <td className="px-3 py-3 text-xs text-ink-soft">{d.reason.slice(0, 80)}…</td>
              <td className="px-3 py-3"><Badge tone={tone(d.status) as "amber" | "red" | "green"}>{d.status.toLowerCase()}</Badge></td>
              <td className="px-3 py-3 text-xs">{d.resolution || "Under review"}{d.scoreAfter !== undefined && <span className="ml-1 text-teal">({d.scoreAfter})</span>}</td>
            </tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}
