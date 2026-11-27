"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Badge, Button, Card, Input, Label, Modal, Select, Table } from "@/components/ui";
import { api, patch, post } from "@/lib/client/api";
import type { PublicUser } from "@/lib/shared/types";

export default function AdminUsersPage() {
  const users = useQuery({ queryKey: ["admin-users"], queryFn: () => api<{ users: PublicUser[] }>("/api/admin/users") });
  const [creating, setCreating] = React.useState(false);
  const [form, setForm] = React.useState({ name: "", email: "", role: "EXAMINER", password: "changeme123" });

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div><h1 className="font-serif text-3xl font-bold">Users & access</h1><p className="mt-1 text-sm text-ink-muted">Roles are enforced on the server and mirrored in the database.</p></div>
        <Button variant="teal" size="sm" onClick={() => setCreating(true)}><Plus size={15} /> Invite user</Button>
      </div>
      <Card className="p-5">
        <Table headers={["Name", "Email", "Role", "Status", "MFA", ""]}>
          {(users.data?.users ?? []).map((u) => (
            <tr key={u.id}>
              <td className="px-3 py-3 text-sm font-medium">{u.name}</td>
              <td className="px-3 py-3 text-xs text-ink-muted">{u.email}</td>
              <td className="px-3 py-3">
                <Select className="w-32 py-1 text-xs" value={u.role} onChange={async (e) => {
                  try { await patch("/api/admin/users", { id: u.id, role: e.target.value }); toast.success("Role updated"); users.refetch(); }
                  catch (error) { toast.error(error instanceof Error ? error.message : "Failed"); }
                }}><option>ADMIN</option><option>EXAMINER</option><option>CANDIDATE</option></Select>
              </td>
              <td className="px-3 py-3"><Badge tone={u.active ? "green" : "red"}>{u.active ? "active" : "inactive"}</Badge></td>
              <td className="px-3 py-3 text-xs">{u.mfaEnabled ? "yes" : "no"}</td>
              <td className="px-3 py-3 text-right"><Button size="sm" variant="ghost" onClick={async () => {
                try { await patch("/api/admin/users", { id: u.id, mfaEnabled: !u.mfaEnabled }); users.refetch(); }
                catch (error) { toast.error(error instanceof Error ? error.message : "Failed"); }
              }}>Toggle MFA</Button></td>
            </tr>
          ))}
        </Table>
      </Card>
      <Modal open={creating} onClose={() => setCreating(false)} title="Invite a user">
        <div className="space-y-4">
          <div><Label>Name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div><Label>Email</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <div><Label>Role</Label><Select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}><option>ADMIN</option><option>EXAMINER</option><option>CANDIDATE</option></Select></div>
          <div><Label>Temporary password</Label><Input value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
          <Button variant="teal" className="w-full" onClick={async () => {
            try { await post("/api/admin/users", form); toast.success("User created"); setCreating(false); users.refetch(); }
            catch (error) { toast.error(error instanceof Error ? error.message : "Failed"); }
          }}>Create account</Button>
        </div>
      </Modal>
    </div>
  );
}
