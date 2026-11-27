"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ScrollText, ShieldCheck, Users } from "lucide-react";
import { AnimatedNumber, SpotlightCard, StaggerItem, StaggerList } from "@/components/Motion";
import { Badge, Button, Card } from "@/components/ui";
import { api, post } from "@/lib/client/api";
import { toast } from "sonner";

export default function AdminHome() {
  const users = useQuery({ queryKey: ["admin-users"], queryFn: () => api<{ users: Array<{ id: string; role: string; active: boolean }> }>("/api/admin/users") });
  const audit = useQuery({ queryKey: ["admin-audit"], queryFn: () => api<{ logs: unknown[] }>("/api/admin/audit") });
  return (
    <div className="space-y-6">
      <div><h1 className="font-serif text-3xl font-bold">Administration</h1><p className="mt-1 text-sm text-ink-muted">Manage accounts, access and the immutable audit trail.</p></div>
      <StaggerList className="grid gap-4 sm:grid-cols-3">
        <StaggerItem>
          <SpotlightCard className="h-full p-5">
            <p className="text-xs text-ink-muted">Accounts</p>
            <p className="mt-2 font-serif text-3xl font-bold">
              {users.data ? <AnimatedNumber value={users.data.users.length} /> : "—"}
            </p>
          </SpotlightCard>
        </StaggerItem>
        <StaggerItem>
          <SpotlightCard className="h-full p-5">
            <p className="text-xs text-ink-muted">Audit entries</p>
            <p className="mt-2 font-serif text-3xl font-bold">
              {audit.data ? <AnimatedNumber value={audit.data.logs.length} /> : "—"}
            </p>
          </SpotlightCard>
        </StaggerItem>
        <StaggerItem>
          <SpotlightCard className="h-full p-5">
            <div className="flex items-center gap-2 text-teal"><ShieldCheck size={17} /><p className="text-sm font-semibold">MOCK MODE</p></div>
            <p className="mt-2 text-xs text-ink-muted">Data is stored locally and can be swapped for Supabase later.</p>
          </SpotlightCard>
        </StaggerItem>
      </StaggerList>
      <div className="flex flex-wrap gap-3">
        <Link href="/admin/users"><Button variant="teal">Manage users</Button></Link>
        <Link href="/admin/audit"><Button variant="outline">View audit log</Button></Link>
        <Button variant="outline" onClick={async () => {
          if (!confirm("Reset all demo data?")) return;
          try { await post("/api/demo/reset"); toast.success("Demo data reset — sign in again"); window.location.href = "/login"; }
          catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
        }}>Reset demo data</Button>
      </div>
    </div>
  );
}
