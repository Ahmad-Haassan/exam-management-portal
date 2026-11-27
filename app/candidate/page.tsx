"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Clock, FileText, ShieldCheck, WifiOff } from "lucide-react";
import { toast } from "sonner";
import { AnimatedNumber, SpotlightCard, StaggerItem, StaggerList } from "@/components/Motion";
import { Badge, Button, Card, EmptyState, Skeleton } from "@/components/ui";
import { api, post } from "@/lib/client/api";
import { useAuth } from "@/lib/client/auth";
import type { ExamSummary } from "@/lib/shared/types";

type AttemptInfo = { id: string; examId: string; status: string; deadlineAt: string; score?: number };

export default function CandidateHome() {
  const { user } = useAuth();
  const router = useRouter();
  const exams = useQuery({ queryKey: ["my-exams"], queryFn: () => api<{ exams: ExamSummary[] }>("/api/exams") });
  const attempts = useQuery({
    queryKey: ["my-attempts"],
    queryFn: async () => {
      const list = exams.data?.exams ?? [];
      const results = await Promise.all(
        list.map((e) => api<{ attempt: AttemptInfo | null }>(`/api/exams/${e.id}/attempts`).catch(() => ({ attempt: null }))),
      );
      return results.map((r) => r.attempt).filter(Boolean) as AttemptInfo[];
    },
    enabled: !!exams.data,
  });

  const groups = [
    { key: "ONGOING", label: "Available now", tone: "green" as const, icon: Clock },
    { key: "PUBLISHED", label: "Upcoming", tone: "blue" as const, icon: FileText },
    { key: "COMPLETED", label: "Completed", tone: "neutral" as const, icon: ShieldCheck },
  ];
  const rows = exams.data?.exams ?? [];

  const start = async (examId: string) => {
    try {
      const data = await post<{ attemptId: string }>(`/api/exams/${examId}/attempts`);
      router.push(`/candidate/attempts/${data.attemptId}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not start exam");
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-teal">Candidate dashboard</p>
        <h1 className="mt-1 font-serif text-3xl font-bold">Assigned to you, {user?.name.split(" ")[0]}.</h1>
        <p className="mt-1 text-sm text-ink-muted">Your timer starts when you enter. Leaving the room will not add time.</p>
      </div>

      <StaggerList className="grid gap-4 sm:grid-cols-3">
        <StaggerItem>
          <SpotlightCard className="h-full p-5">
            <p className="text-xs text-ink-muted">Enrolled exams</p>
            <p className="mt-2 font-serif text-3xl font-bold"><AnimatedNumber value={rows.length} /></p>
          </SpotlightCard>
        </StaggerItem>
        <StaggerItem>
          <SpotlightCard className="h-full p-5">
            <p className="text-xs text-ink-muted">Attempts started</p>
            <p className="mt-2 font-serif text-3xl font-bold"><AnimatedNumber value={attempts.data?.length ?? 0} /></p>
          </SpotlightCard>
        </StaggerItem>
        <StaggerItem>
          <SpotlightCard className="h-full border-teal/30 bg-teal/5 p-5">
            <div className="flex items-center gap-2 text-teal"><WifiOff size={16} /><p className="text-xs font-semibold uppercase tracking-wider">Offline capable</p></div>
            <p className="mt-2 text-sm text-ink-soft">Answers are saved on this device first and synced when you reconnect.</p>
          </SpotlightCard>
        </StaggerItem>
      </StaggerList>

      {exams.isLoading ? <Skeleton className="h-48" /> : rows.length === 0 ? (
        <EmptyState title="No exams assigned yet" hint="Ask your examiner to enroll you using your email address." />
      ) : groups.map((group) => {
        const list = rows.filter((e) => e.status === group.key);
        if (!list.length) return null;
        return (
          <section key={group.key}>
            <div className="mb-3 flex items-center gap-2"><group.icon size={17} className="text-teal" /><h2 className="font-serif text-xl font-semibold">{group.label}</h2><Badge tone={group.tone}>{list.length}</Badge></div>
            <StaggerList className="grid gap-4 md:grid-cols-2">
              {list.map((exam) => {
                const attempt = attempts.data?.find((a) => a.examId === exam.id && a.status === "IN_PROGRESS");
                return (
                  <StaggerItem key={exam.id}>
                    <Card interactive className="p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div><h3 className="font-semibold">{exam.title}</h3><p className="mt-1 text-xs text-ink-muted">{exam.durationMin} min · {exam.totalMarks} marks</p></div>
                        <Badge tone={exam.status === "ONGOING" ? "green" : exam.status === "COMPLETED" ? "teal" : "blue"}>
                          {exam.status === "ONGOING" && <span className="h-1.5 w-1.5 animate-pulse-soft rounded-full bg-emerald-600" />}
                          {exam.status.toLowerCase()}
                        </Badge>
                      </div>
                      <p className="mt-3 text-xs text-ink-soft">Window: {new Date(exam.startAt).toLocaleString()} → {new Date(exam.endAt).toLocaleString()}</p>
                      <div className="mt-4 flex gap-2">
                        <Link href={`/candidate/exams/${exam.id}`}><Button variant="outline" size="sm">View details</Button></Link>
                        {exam.status === "ONGOING" && (
                          <Button variant="teal" size="sm" className="group" onClick={() => start(exam.id)}>
                            Start exam <ArrowRight size={14} className="transition-transform duration-150 group-hover:translate-x-0.5" />
                          </Button>
                        )}
                      </div>
                      {attempt && <p className="mt-2 text-xs text-teal">Attempt in progress</p>}
                    </Card>
                  </StaggerItem>
                );
              })}
            </StaggerList>
          </section>
        );
      })}
    </div>
  );
}
