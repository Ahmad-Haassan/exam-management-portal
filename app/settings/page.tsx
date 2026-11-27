"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { Badge, Button, Card, Label, Select } from "@/components/ui";
import { useAuth } from "@/lib/client/auth";
import type { Prefs } from "@/lib/shared/types";

export default function SettingsPage() {
  const { user, savePrefs } = useAuth();
  const router = useRouter();
  const [prefs, setPrefs] = React.useState<Prefs | null>(user?.prefs ?? null);
  React.useEffect(() => { if (user) setPrefs(user.prefs); }, [user]);
  if (!user || !prefs) return <div className="py-20 text-center text-sm text-ink-muted">Loading preferences…</div>;

  const update = (patch: Partial<Prefs>) => setPrefs((p) => (p ? { ...p, ...patch } : p));
  const save = async () => {
    try { await savePrefs(prefs); toast.success("Preferences saved"); router.refresh(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
  };

  return (
    <AppShell>
    <div className="mx-auto max-w-2xl space-y-6">
      <div><h1 className="font-serif text-3xl font-bold">Preferences</h1><p className="mt-1 text-sm text-ink-muted">Saved to your account and applied in the exam workspace.</p></div>
      <Card className="space-y-4 p-6">
        <div><Label>Font size</Label><Select value={prefs.fontSize} onChange={(e) => update({ fontSize: e.target.value as Prefs["fontSize"] })}><option value="sm">Small</option><option value="md">Regular</option><option value="lg">Large</option></Select></div>
        <div><Label>Theme</Label><Select value={prefs.theme} onChange={(e) => update({ theme: e.target.value as Prefs["theme"] })}><option value="light">Light</option><option value="dark">Dark</option><option value="system">System</option></Select></div>
        <label className="flex items-center gap-3 text-sm"><input type="checkbox" checked={prefs.highContrast} onChange={(e) => update({ highContrast: e.target.checked })} /> High contrast borders</label>
        <div><Label>Question palette position</Label><Select value={prefs.palettePosition} onChange={(e) => update({ palettePosition: e.target.value as Prefs["palettePosition"] })}><option value="left">Left</option><option value="right">Right</option></Select></div>
        <label className="flex items-center gap-3 text-sm"><input type="checkbox" checked={prefs.splitLayout} onChange={(e) => update({ splitLayout: e.target.checked })} /> Split layout with scratchpad</label>
        <div className="flex items-center gap-2"><Badge tone="teal">Account</Badge><span className="text-sm">{user.email} · {user.role.toLowerCase()}</span></div>
        <Button variant="teal" onClick={save}>Save preferences</Button>
      </Card>
    </div>
    </AppShell>
  );
}
