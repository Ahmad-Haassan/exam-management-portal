import { AppShell, RoleGuard } from "@/components/AppShell";

export default function CandidateLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoleGuard allow={["CANDIDATE"]}>
      <AppShell>{children}</AppShell>
    </RoleGuard>
  );
}
