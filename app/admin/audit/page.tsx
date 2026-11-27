"use client";

import { useQuery } from "@tanstack/react-query";
import { ScrollText } from "lucide-react";
import { Badge, Card, Table } from "@/components/ui";
import { api } from "@/lib/client/api";

type Log = {
  id: string;
  actor: string;
  action: string;
  entity: string;
  entityId?: string;
  at: string;
  before?: unknown;
  after?: unknown;
};

export default function AuditPage() {
  const logs = useQuery({ queryKey: ["admin-audit"], queryFn: () => api<{ logs: Log[] }>("/api/admin/audit") });
  return (
    <div className="space-y-6">
      <div><h1 className="font-serif text-3xl font-bold">Audit log</h1><p className="mt-1 text-sm text-ink-muted">Every role change, publish, grade and dispute decision is recorded.</p></div>
      <Card className="p-5">
        <div className="mb-4 flex items-center gap-2 text-sm font-semibold"><ScrollText size={17} className="text-teal" /> {logs.data?.logs.length ?? 0} entries</div>
        <Table headers={["When", "Actor", "Action", "Entity", "Details"]}>
          {(logs.data?.logs ?? []).map((log) => (
            <tr key={log.id}>
              <td className="px-3 py-2.5 text-xs text-ink-muted">{new Date(log.at).toLocaleString()}</td>
              <td className="px-3 py-2.5 text-xs font-medium">{log.actor}</td>
              <td className="px-3 py-2.5"><Badge tone="teal">{log.action.replaceAll("_", " ")}</Badge></td>
              <td className="px-3 py-2.5 text-xs">{log.entity}{log.entityId && <span className="ml-1 font-mono text-[10px] text-ink-muted">{log.entityId.slice(0, 12)}</span>}</td>
              <td className="px-3 py-2.5 font-mono text-[10px] text-ink-muted">{log.after !== undefined ? JSON.stringify(log.after).slice(0, 80) : "—"}</td>
            </tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}
