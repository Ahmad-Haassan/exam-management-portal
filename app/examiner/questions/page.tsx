"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, Download, Plus, Trash2, Upload } from "lucide-react";
import Papa from "papaparse";
import { toast } from "sonner";
import { Badge, Button, Card, Input, Label, Modal, Select, Table, Textarea, cn } from "@/components/ui";
import { api, del, post } from "@/lib/client/api";
import type { Category, Question } from "@/lib/shared/types";

export default function QuestionsPage() {
  const questions = useQuery({ queryKey: ["questions-all"], queryFn: () => api<{ questions: Question[] }>("/api/questions") });
  const categories = useQuery({ queryKey: ["categories"], queryFn: () => api<{ categories: Category[] }>("/api/categories") });
  const [search, setSearch] = React.useState("");
  const [editing, setEditing] = React.useState<Question | "new" | null>(null);
  const [importOpen, setImportOpen] = React.useState(false);
  const rows = (questions.data?.questions ?? []).filter((q) => q.text.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="font-serif text-3xl font-bold">Question bank</h1><p className="mt-1 text-sm text-ink-muted">Build once, reuse across papers. Edits never affect active attempts.</p></div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}><Upload size={15} /> Import CSV</Button>
          <Button variant="teal" size="sm" onClick={() => setEditing("new")}><Plus size={15} /> New question</Button>
        </div>
      </div>
      <Card className="p-5">
        <div className="relative mb-4 max-w-sm"><Input className="pl-9" placeholder="Search questions" value={search} onChange={(e) => setSearch(e.target.value)} /><BookOpen size={15} className="absolute left-3 top-3 text-ink-muted" /></div>
        <Table headers={["Question", "Category", "Type", "Level", "Marks", ""]}>
          {rows.map((q) => (
            <tr key={q.id} className="hover:bg-ink/[0.02]">
              <td className="px-3 py-3 text-sm">{q.text.slice(0, 90)}</td>
              <td className="px-3 py-3 text-xs text-ink-muted">{categories.data?.categories.find((c) => c.id === q.categoryId)?.name ?? q.categoryId}</td>
              <td className="px-3 py-3 text-xs">{q.type.toLowerCase()}</td>
              <td className="px-3 py-3"><Badge tone={q.difficulty === 1 ? "green" : q.difficulty === 2 ? "amber" : "red"}>{["", "easy", "medium", "hard"][q.difficulty]}</Badge></td>
              <td className="px-3 py-3 text-sm">{q.marks}</td>
              <td className="px-3 py-3 text-right">
                <div className="flex justify-end gap-1">
                  <Button size="sm" variant="ghost" onClick={() => setEditing(q)}>Edit</Button>
                  <Button size="sm" variant="ghost" onClick={async () => {
                    if (!confirm("Delete this question?")) return;
                    try { await del(`/api/questions/${q.id}`); toast.success("Deleted"); questions.refetch(); }
                    catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
                  }}><Trash2 size={14} className="text-red-600" /></Button>
                </div>
              </td>
            </tr>
          ))}
        </Table>
      </Card>
      <QuestionEditor value={editing} categories={categories.data?.categories ?? []} onClose={() => setEditing(null)} saved={() => { setEditing(null); questions.refetch(); }} />
      <ImportModal open={importOpen} onClose={() => setImportOpen(false)} done={() => questions.refetch()} />
    </div>
  );
}

function QuestionEditor({
  value,
  categories,
  onClose,
  saved,
}: {
  value: Question | "new" | null;
  categories: Category[];
  onClose: () => void;
  saved: () => void;
}) {
  const [text, setText] = React.useState("");
  const [type, setType] = React.useState<Question["type"]>("SINGLE");
  const [categoryId, setCategoryId] = React.useState("cat_algebra");
  const [difficulty, setDifficulty] = React.useState<1 | 2 | 3>(1);
  const [marks, setMarks] = React.useState(2);
  const [negative, setNegative] = React.useState(0);
  const [explanation, setExplanation] = React.useState("");
  const [options, setOptions] = React.useState<Array<{ id?: string; text: string; isCorrect: boolean }>>([
    { text: "", isCorrect: true }, { text: "", isCorrect: false },
  ]);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (!value || value === "new") return;
    setText(value.text); setType(value.type); setCategoryId(value.categoryId);
    setDifficulty(value.difficulty); setMarks(value.marks); setNegative(value.negativeMarking);
    setExplanation(value.explanation); setOptions(value.options);
  }, [value]);

  const save = async () => {
    setBusy(true);
    try {
      const body = { text, type, categoryId, difficulty, marks, negativeMarking: negative, explanation, options: type === "WRITTEN" ? [] : options.filter((o) => o.text.trim()) };
      if (value && value !== "new") await post(`/api/questions/${value.id}`, body);
      else await post("/api/questions", body);
      toast.success("Question saved"); saved();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Failed"); }
    finally { setBusy(false); }
  };

  return (
    <Modal open={!!value} onClose={onClose} title={value === "new" ? "New question" : "Edit question"} wide>
      <div className="space-y-4">
        <div><Label>Question text</Label><Textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} /></div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div><Label>Category</Label><Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></div>
          <div><Label>Type</Label><Select value={type} onChange={(e) => setType(e.target.value as Question["type"])}><option value="SINGLE">Single choice</option><option value="MULTI">Multiple choice</option><option value="WRITTEN">Written</option></Select></div>
          <div><Label>Difficulty</Label><Select value={difficulty} onChange={(e) => setDifficulty(Number(e.target.value) as 1 | 2 | 3)}><option value={1}>Easy</option><option value={2}>Medium</option><option value={3}>Hard</option></Select></div>
          <div><Label>Marks</Label><Input type="number" min={1} value={marks} onChange={(e) => setMarks(Number(e.target.value))} /></div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2"><div><Label>Negative marking</Label><Input type="number" min={0} step={0.5} value={negative} onChange={(e) => setNegative(Number(e.target.value))} /></div><div><Label>Explanation</Label><Input value={explanation} onChange={(e) => setExplanation(e.target.value)} /></div></div>
        {type !== "WRITTEN" && (
          <div>
            <Label>Options (check the correct ones)</Label>
            <div className="space-y-2">
              {options.map((o, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input type="checkbox" checked={o.isCorrect} onChange={() => setOptions((prev) => prev.map((x, j) => j === i ? { ...x, isCorrect: type === "SINGLE" ? true : !x.isCorrect } : type === "SINGLE" ? { ...x, isCorrect: false } : x))} />
                  <Input value={o.text} onChange={(e) => setOptions((prev) => prev.map((x, j) => j === i ? { ...x, text: e.target.value } : x))} placeholder={`Option ${i + 1}`} />
                  {options.length > 2 && <Button variant="ghost" size="icon" onClick={() => setOptions((prev) => prev.filter((_, j) => j !== i))}><Trash2 size={14} /></Button>}
                </div>
              ))}
            </div>
            <Button variant="ghost" size="sm" className="mt-2" onClick={() => setOptions((prev) => [...prev, { text: "", isCorrect: false }])}><Plus size={14} /> Add option</Button>
          </div>
        )}
        <Button variant="teal" loading={busy} onClick={save}>Save question</Button>
      </div>
    </Modal>
  );
}

function ImportModal({ open, onClose, done }: { open: boolean; onClose: () => void; done: () => void }) {
  const [result, setResult] = React.useState<{ imported: number; failed: number; errors: Array<{ row: number; message: string }> } | null>(null);
  const [busy, setBusy] = React.useState(false);
  const onFile = (file: File) => {
    Papa.parse<Record<string, string>>(file, {
      header: true,
      complete: async (parsed) => {
        setBusy(true);
        try {
          const data = await post<{ imported: number; failed: number; errors: Array<{ row: number; message: string }> }>("/api/import", {
            kind: "questions",
            rows: parsed.data.map((row) => ({
              ...row,
              categoryId: row.categoryId || "cat_algebra",
              difficulty: Number(row.difficulty || 1),
              marks: Number(row.marks || 2),
              options: row.options,
            })),
          });
          setResult(data); toast.success(`${data.imported} questions imported`); done();
        } catch (e) { toast.error(e instanceof Error ? e.message : "Import failed"); }
        finally { setBusy(false); }
      },
    });
  };
  return (
    <Modal open={open} onClose={onClose} title="Import questions">
      <p className="mb-3 text-sm text-ink-soft">CSV columns: text, type, difficulty, marks, categoryId, options. Separate options with <code className="rounded bg-ink/5 px-1">|</code> and prefix the correct one with <code className="rounded bg-ink/5 px-1">*</code>.</p>
      <Input type="file" accept=".csv" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
      {busy && <p className="mt-3 text-sm text-ink-muted">Importing…</p>}
      {result && (
        <div className="mt-4 rounded-lg bg-ink/[0.03] p-3 text-sm">
          <p>{result.imported} imported · {result.failed} failed</p>
          {result.errors.map((e) => <p key={e.row} className="text-xs text-red-600">Row {e.row}: {e.message}</p>)}
        </div>
      )}
    </Modal>
  );
}
