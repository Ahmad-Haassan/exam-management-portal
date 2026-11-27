"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/client/auth";

export default function DashboardPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (loading) return;
    if (!user) router.replace("/login");
    else router.replace(user.role === "CANDIDATE" ? "/candidate" : user.role === "ADMIN" ? "/admin" : "/examiner");
  }, [loading, user, router]);
  return <main className="grid min-h-screen place-items-center text-sm text-ink-muted">Redirecting…</main>;
}
