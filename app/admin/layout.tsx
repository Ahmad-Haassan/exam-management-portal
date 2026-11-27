import { AppShell, RoleGuard } from "@/components/AppShell";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoleGuard allow={["ADMIN"]}>
      <AppShell>{children}</AppShell>
    </RoleGuard>
  );
}
