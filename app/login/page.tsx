"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button, Card, Input, Label } from "@/components/ui";
import { useAuth } from "@/lib/client/auth";
import type { Role } from "@/lib/shared/types";

const homeFor: Record<Role, string> = {
  ADMIN: "/admin",
  EXAMINER: "/examiner",
  CANDIDATE: "/candidate",
};

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { login } = useAuth();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const user = await login(email, password);
      toast.success(`Welcome, ${user.name.split(" ")[0]}`);
      router.push(params.get("next") || homeFor[user.role]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Sign in failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-md animate-fade-up">
        <Link href="/" className="mb-6 inline-flex items-center gap-2 text-sm text-ink-muted hover:text-ink">
          <ArrowLeft size={15} /> Back to home
        </Link>
        <Card className="p-8">
          <div className="mb-6 flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-xl bg-ink text-white">
              <ShieldCheck size={22} />
            </div>
            <div>
              <h1 className="font-serif text-2xl font-bold">Welcome back</h1>
              <p className="text-sm text-ink-muted">Sign in to your workspace</p>
            </div>
          </div>
          <form onSubmit={submit} className="space-y-4">
            <div>
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@university.edu" />
            </div>
            <div>
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
            </div>
            <Button type="submit" variant="teal" className="w-full" loading={loading}>
              Sign in
            </Button>
          </form>
          <p className="mt-6 text-center text-sm text-ink-muted">
            New candidate? <Link className="link font-semibold" href="/register">Create an account</Link>
          </p>
        </Card>
        <Card className="mt-4 border-dashed p-4 text-xs text-ink-soft">
          <p className="mb-2 font-semibold text-ink">Demo accounts</p>
          <p>admin@exam.demo / admin123</p>
          <p>examiner@exam.demo / examiner123</p>
          <p>sana@exam.demo / student123</p>
        </Card>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <React.Suspense fallback={<div className="p-10 text-center text-sm text-ink-muted">Loading…</div>}>
      <LoginForm />
    </React.Suspense>
  );
}
