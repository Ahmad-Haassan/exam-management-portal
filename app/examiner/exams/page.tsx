"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { FilePlus2, Pencil, PlayCircle, Search } from "lucide-react";
import { Badge, Button, Card, Input, Table } from "@/components/ui";
import { api, post } from "@/lib/client/api";
import type { ExamSummary } from "@/lib/shared/types";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import * as React from "react";

export default function ExamsPage() {
  const router = useRouter();
  const [search, setSearch] = React.useState("");
  const exams = useQuery({
    queryKey: ["exams"],
    queryFn: () => api<{ exams: ExamSummary[] }>("/api/exams"),
  });
  const rows = (exams.data?.exams ?? []).filter((e) => e.title.toLowerCase().includes(search.toLowerCase()));

  const quickPublish = async (id: string) => {
    try {
      await post(`/api/exams/${id}/publish`);
      toast.success("Exam published");
      exams.refetch();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not publish");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold">Exams</h1>
          <p className="mt-1 text-sm text-ink-muted">Draft, publish and manage every assessment.</p>
        </div>
        <Link href="/examiner/exams/new"><Button variant="teal"><FilePlus2 size={16} /> New exam</Button></Link>
      </div>
      <Card className="p-5">
        <div className="relative mb-4 max-w-sm">
          <Search size={16} className="absolute left-3 top-3 text-ink-muted" />
          <Input className="pl-9" placeholder="Search exams" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Table headers={["Exam", "Status", "Window", "Candidates", "Actions"]}>
          {rows.map((exam) => (
            <tr key={exam.id} className="hover:bg-ink/[0.02]">
              <td className="px-3 py-3">
                <button onClick={() => router.push(`/examiner/exams/${exam.id}`)} className="text-left font-semibold hover:text-teal">{exam.title}</button>
                <p className="text-[11px] text-ink-muted">{exam.totalMarks} marks · {exam.durationMin} min</p>
              </td>
              <td className="px-3 py-3"><Badge tone={exam.status === "ONGOING" ? "green" : exam.status === "PUBLISHED" ? "blue" : exam.status === "COMPLETED" ? "teal" : "neutral"}>{exam.status.toLowerCase()}</Badge></td>
              <td className="px-3 py-3 text-xs text-ink-soft">{new Date(exam.startAt).toLocaleString()}</td>
              <td className="px-3 py-3 text-sm">{exam.enrolled}</td>
              <td className="px-3 py-3">
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" onClick={() => router.push(`/examiner/exams/${exam.id}`)} aria-label="Open"><Pencil size={15} /></Button>
                  {!exam.isPublished && <Button variant="ghost" size="icon" onClick={() => quickPublish(exam.id)} aria-label="Publish"><PlayCircle size={16} className="text-teal" /></Button>}
                </div>
              </td>
            </tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}
