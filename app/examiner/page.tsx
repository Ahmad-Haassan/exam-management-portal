"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ClipboardList, FilePlus2, ShieldAlert, Users } from "lucide-react";
import { AnimatedNumber, SpotlightCard, StaggerItem, StaggerList } from "@/components/Motion";
import { Badge, Button, Card, EmptyState, Skeleton, Table } from "@/components/ui";
import { api } from "@/lib/client/api";
import type { Dispute, ExamSummary } from "@/lib/shared/types";
import { useAuth } from "@/lib/client/auth";

const statusTone = {
  DRAFT: "neutral",
  PUBLISHED: "blue",
  ONGOING: "green",
  COMPLETED: "teal",
} as const;

export default function ExaminerHome() {
  const { user } = useAuth();
  const exams = useQuery({
    queryKey: ["exams"],
    queryFn: () => api<{ exams: ExamSummary[] }>("/api/exams"),
  });
  const disputes = useQuery({
    queryKey: ["disputes-all"],
    queryFn: () => api<{ disputes: Dispute[] }>("/api/disputes?scope=all"),
  });
  const rows = exams.data?.exams ?? [];
  const totalEnrolled = rows.reduce((sum, e) => sum + e.enrolled, 0);
  const totalAttempts = rows.reduce((sum, e) => sum + e.attempts, 0);
  const openDisputes = (disputes.data?.disputes ?? []).filter((d) => d.status === "OPEN").length;

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-teal">Examiner workspace</p>
          <h1 className="mt-1 font-serif text-3xl font-bold">Good to see you, {user?.name.split(" ")[0]}.</h1>
          <p className="mt-1 text-sm text-ink-muted">Create papers, watch live attempts, and defend every result.</p>
        </div>
        <Link href="/examiner/exams/new">
          <Button variant="teal"><FilePlus2 size={16} /> Create exam</Button>
        </Link>
      </div>

      <StaggerList className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Exams", value: rows.length, icon: ClipboardList, tone: "text-teal" },
          { label: "Enrolled candidates", value: totalEnrolled, icon: Users, tone: "text-blue-600" },
          { label: "Attempts recorded", value: totalAttempts, icon: FilePlus2, tone: "text-saffron" },
          { label: "Open disputes", value: openDisputes, icon: ShieldAlert, tone: "text-red-600" },
        ].map((stat) => (
          <StaggerItem key={stat.label}>
            <SpotlightCard className="p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">{stat.label}</p>
                <stat.icon size={18} className={stat.tone} />
              </div>
              <p className="mt-3 font-serif text-3xl font-bold">
                <AnimatedNumber value={stat.value} />
              </p>
            </SpotlightCard>
          </StaggerItem>
        ))}
      </StaggerList>

      <Card className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-serif text-xl font-semibold">Recent exams</h2>
          <Link href="/examiner/exams" className="link text-sm font-semibold">View all <ArrowRight size={13} className="inline" /></Link>
        </div>
        {exams.isLoading ? (
          <Skeleton className="h-40" />
        ) : rows.length === 0 ? (
          <EmptyState title="No exams yet" hint="Create your first exam to start enrolling candidates." />
        ) : (
          <Table headers={["Exam", "Window", "Status", "Enrolled", "Attempts", "Results"]}>
            {rows.slice(0, 6).map((exam) => (
              <tr key={exam.id} className="hover:bg-ink/[0.02]">
                <td className="px-3 py-3">
                  <Link href={`/examiner/exams/${exam.id}`} className="font-semibold hover:text-teal">{exam.title}</Link>
                  <p className="text-[11px] text-ink-muted">{exam.durationMin} min · {exam.totalMarks} marks</p>
                </td>
                <td className="px-3 py-3 text-xs text-ink-soft">
                  {new Date(exam.startAt).toLocaleDateString()} → {new Date(exam.endAt).toLocaleDateString()}
                </td>
                <td className="px-3 py-3">
                  <Badge tone={statusTone[exam.status]}>
                    {exam.status === "ONGOING" && <span className="h-1.5 w-1.5 animate-pulse-soft rounded-full bg-emerald-600" />}
                    {exam.status.toLowerCase()}
                  </Badge>
                </td>
                <td className="px-3 py-3 text-sm">{exam.enrolled}</td>
                <td className="px-3 py-3 text-sm">{exam.attempts}</td>
                <td className="px-3 py-3"><Badge tone={exam.resultsPublished ? "green" : "neutral"}>{exam.resultsPublished ? "published" : "hidden"}</Badge></td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  );
}
