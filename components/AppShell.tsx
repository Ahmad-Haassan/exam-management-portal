"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  ClipboardCheck,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  ScrollText,
  Settings,
  ShieldCheck,
  Sun,
  Users,
  Wifi,
  WifiOff,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { useAuth } from "@/lib/client/auth";
import { useNetwork } from "@/lib/client/network";
import type { Role } from "@/lib/shared/types";
import { EASE_OUT, PageTransition, ScrollProgressBar } from "./Motion";
import { Badge, Button, cn } from "./ui";

type NavItem = { href: string; label: string; icon: React.ElementType };

const navByRole: Record<Role, NavItem[]> = {
  ADMIN: [
    { href: "/admin", label: "Overview", icon: LayoutDashboard },
    { href: "/admin/users", label: "Users & access", icon: Users },
    { href: "/admin/audit", label: "Audit log", icon: ScrollText },
    { href: "/examiner", label: "Examiner workspace", icon: ClipboardCheck },
  ],
  EXAMINER: [
    { href: "/examiner", label: "Overview", icon: LayoutDashboard },
    { href: "/examiner/exams", label: "Exams", icon: FileText },
    { href: "/examiner/questions", label: "Question bank", icon: BookOpen },
    { href: "/examiner/students", label: "Candidates", icon: Users },
    { href: "/examiner/verify", label: "Integrity audit", icon: ShieldCheck },
    { href: "/settings", label: "Preferences", icon: Settings },
  ],
  CANDIDATE: [
    { href: "/candidate", label: "My exams", icon: LayoutDashboard },
    { href: "/candidate/results", label: "Results", icon: GraduationCap },
    { href: "/candidate/disputes", label: "Disputes", icon: ScrollText },
    { href: "/settings", label: "Preferences", icon: Settings },
  ],
};

export function RoleGuard({
  allow,
  children,
}: {
  allow: Role[];
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();
  const router = useRouter();
  React.useEffect(() => {
    if (loading) return;
    if (!user) router.replace(`/login?next=${encodeURIComponent(window.location.pathname)}`);
    else if (!allow.includes(user.role)) router.replace("/dashboard");
  }, [loading, user, allow, router]);
  if (loading || !user || !allow.includes(user.role)) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-sm text-ink-muted">Loading workspace…</div>
      </div>
    );
  }
  return <>{children}</>;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const network = useNetwork();
  const [open, setOpen] = React.useState(false);
  const items = user ? navByRole[user.role] : [];

  const signOut = async () => {
    await logout();
    router.push("/login");
  };

  return (
    <div className="min-h-screen">
      <ScrollProgressBar />
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: EASE_OUT }}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-30 bg-ink/35 backdrop-blur-[2px] lg:hidden"
            aria-hidden="true"
          />
        )}
      </AnimatePresence>
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-paper-line bg-paper-card transition-transform duration-300 ease-out lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-16 items-center gap-2 border-b border-paper-line px-5">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-ink text-sm font-bold text-white transition-transform duration-200 hover:scale-105">SE</div>
          <div>
            <p className="font-serif text-base font-bold leading-tight">Secure Exam</p>
            <p className="text-[10px] uppercase tracking-widest text-ink-muted">Assessment platform</p>
          </div>
        </div>
        <nav className="scroll-thin flex-1 space-y-1 overflow-y-auto p-3">
          {items.map((item) => {
            const active = pathname === item.href || (item.href !== "/" && pathname.startsWith(`${item.href}/`));
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={cn(
                  "relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors duration-150",
                  active ? "text-white" : "text-ink-soft hover:bg-ink/5 hover:text-ink",
                )}
              >
                {active && (
                  <motion.span
                    layoutId="sidebar-active-pill"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                    className="absolute inset-0 rounded-xl bg-ink shadow-sm"
                  />
                )}
                <Icon size={17} className="relative z-10" />
                <span className="relative z-10">{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-paper-line p-3">
          {user && (
            <div className="mb-2 flex items-center gap-3 rounded-xl px-2 py-2">
              <div className="grid h-9 w-9 place-items-center rounded-full bg-teal/10 text-sm font-bold text-teal">
                {user.name.slice(0, 1)}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{user.name}</p>
                <p className="truncate text-[11px] text-ink-muted">{user.email}</p>
              </div>
            </div>
          )}
          <Button variant="ghost" size="sm" className="w-full justify-start" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={theme === "dark" ? "sun" : "moon"}
                initial={{ rotate: -45, opacity: 0, scale: 0.8 }}
                animate={{ rotate: 0, opacity: 1, scale: 1 }}
                exit={{ rotate: 45, opacity: 0, scale: 0.8 }}
                transition={{ duration: 0.18, ease: EASE_OUT }}
                className="inline-flex"
              >
                {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
              </motion.span>
            </AnimatePresence>
            Toggle theme
          </Button>
          <Button variant="ghost" size="sm" className="w-full justify-start text-red-600" onClick={signOut}>
            <LogOut size={16} /> Sign out
          </Button>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="no-print sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-paper-line bg-paper/85 px-4 backdrop-blur lg:px-8">
          <button className="rounded-lg p-2 transition-colors hover:bg-ink/5 lg:hidden" onClick={() => setOpen(!open)} aria-label="Menu">
            <Menu size={20} />
          </button>
          <div className="ml-auto flex items-center gap-2">
            <AnimatePresence>
              {network.state !== "online" && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9, y: -4 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.9, y: -4 }}
                  transition={{ duration: 0.2, ease: EASE_OUT }}
                >
                  <Badge tone={network.state === "offline" ? "red" : "amber"}>
                    {network.state === "offline" ? <WifiOff size={12} /> : <Wifi size={12} />}
                    {network.state === "offline" ? "Offline" : "Unstable"}
                  </Badge>
                </motion.div>
              )}
            </AnimatePresence>
            {user && <Badge tone="teal">{user.role.toLowerCase()}</Badge>}
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl px-4 py-8 lg:px-8">
          <PageTransition key={pathname}>{children}</PageTransition>
        </main>
      </div>
    </div>
  );
}
