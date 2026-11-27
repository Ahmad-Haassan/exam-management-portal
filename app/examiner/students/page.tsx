"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { Upload, Users } from "lucide-react";
import Papa from "papaparse";
import { toast } from "sonner";
import { Badge, Button, Card, Input, Modal, Table } from "@/components/ui";
import { api, post } from "@/lib/client/api";
import type { PublicUser } from "@/lib/shared/types";

export default function StudentsPage() {
  const users = useQuery({ queryKey: ["examiner-candidates"], queryFn: () => api<{ users: PublicUser[] }>("/api/examiner/candidates") });
  const [importOpen, setImportOpen] = React.useState(false);
  const candidates = (users.data?.users ?? []).filter((u) => u.role === "CANDIDATE");
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="font-serif text-3xl font-bold">Candidates</h1><p className="mt-1 text-sm text-ink-muted">Accounts created by self-registration or bulk import.</p></div>
        <Button variant="teal" size="sm" onClick={() => setImportOpen(true)}><Upload size={15} /> Bulk import</Button>
      </div>
      <Card className="p-5">
        <div className="mb-4 flex items-center gap-2 text-sm font-semibold"><Users size={17} className="text-teal" /> {candidates.length} candidate accounts</div>
        <Table headers={["Name", "Email", "Status", "MFA"]}>
          {candidates.map((u) => (
            <tr key={u.id}><td className="px-3 py-3 text-sm font-medium">{u.name}</td><td className="px-3 py-3 text-xs text-ink-muted">{u.email}</td><td className="px-3 py-3"><Badge tone={u.active ? "green" : "red"}>{u.active ? "active" : "inactive"}</Badge></td><td className="px-3 py-3 text-xs">{u.mfaEnabled ? "enabled" : "—"}</td></tr>
          ))}
        </Table>
      </Card>
      <Modal open={importOpen} onClose={() => setImportOpen(false)} title="Import candidates">
        <p className="mb-3 text-sm text-ink-soft">CSV columns: name, email. Existing emails are skipped. New accounts use the demo password <code className="rounded bg-ink/5 px-1">student123</code>.</p>
        <Input type="file" accept=".csv" onChange={(e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          Papa.parse<Record<string, string>>(file, {
            header: true,
            complete: async (parsed) => {
              try {
                const result = await post<{ imported: number; failed: number }>("/api/import", { kind: "candidates", rows: parsed.data });
                toast.success(`${result.imported} candidates imported`); users.refetch(); setImportOpen(false);
              } catch (error) { toast.error(error instanceof Error ? error.message : "Import failed"); }
            },
          });
        }} />
      </Modal>
    </div>
  );
}
