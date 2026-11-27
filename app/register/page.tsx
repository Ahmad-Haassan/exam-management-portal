"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GraduationCap } from "lucide-react";
import { toast } from "sonner";
import { PageTransition, ShakeBox } from "@/components/Motion";
import { Button, Card, Input, Label } from "@/components/ui";
import { useAuth } from "@/lib/client/auth";

export default function RegisterPage() {
  const router = useRouter();
  const { register } = useAuth();
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [shakeCount, setShakeCount] = React.useState(0);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await register(name, email, password);
      toast.success("Account created. Ask your examiner for an enrollment.");
      router.push("/candidate");
    } catch (error) {
      setShakeCount((n) => n + 1);
      toast.error(error instanceof Error ? error.message : "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <PageTransition className="w-full max-w-md">
        <ShakeBox trigger={shakeCount}>
          <Card className="p-8">
            <div className="mb-6 flex items-center gap-3">
              <div className="grid h-11 w-11 place-items-center rounded-xl bg-teal/10 text-teal">
                <GraduationCap size={22} />
              </div>
              <div>
                <h1 className="font-serif text-2xl font-bold">Candidate account</h1>
                <p className="text-sm text-ink-muted">Self-register as a student</p>
              </div>
            </div>
            <form onSubmit={submit} className="space-y-4">
              <div>
                <Label htmlFor="name">Full name</Label>
                <Input id="name" required minLength={2} value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="password">Password</Label>
                <Input id="password" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
              <Button type="submit" variant="teal" className="w-full" loading={loading}>
                Create account
              </Button>
            </form>
            <p className="mt-6 text-center text-sm text-ink-muted">
              Already registered? <Link className="link font-semibold" href="/login">Sign in</Link>
            </p>
          </Card>
        </ShakeBox>
      </PageTransition>
    </main>
  );
}
