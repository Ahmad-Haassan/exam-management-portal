import { AppShell, RoleGuard } from "@/components/AppShell";

export default function ExaminerLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoleGuard allow={["EXAMINER", "ADMIN"]}>
      <AppShell>{children}</AppShell>
    </RoleGuard>
  );
}
