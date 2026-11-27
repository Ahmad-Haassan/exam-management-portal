"use client";

import * as React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider, useTheme } from "next-themes";
import { Toaster } from "sonner";
import { AuthProvider, useAuth } from "@/lib/client/auth";
import { Analytics } from "./Analytics";
import { CursorMotion, MatrixBackground, MotionProvider, TouchRippleOverlay } from "./Motion";
import { PWA } from "./PWA";

function PrefsEffects() {
  const { user } = useAuth();
  const { setTheme } = useTheme();
  React.useEffect(() => {
    const prefs = user?.prefs;
    if (!prefs) return;
    setTheme(prefs.theme);
    document.documentElement.style.setProperty("--exam-font-scale", prefs.fontSize === "lg" ? "1.14" : prefs.fontSize === "sm" ? "0.92" : "1");
    document.documentElement.classList.toggle("contrast", prefs.highContrast);
  }, [user?.prefs, setTheme]);
  return null;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = React.useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { staleTime: 15_000, retry: 1, refetchOnWindowFocus: false } },
      }),
  );
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
      <MotionProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <PrefsEffects />
            <PWA />
            <Analytics />
            <MatrixBackground />
            <CursorMotion />
            <TouchRippleOverlay />
            <div className="relative z-10">{children}</div>
            <Toaster richColors position="top-right" />
          </AuthProvider>
        </QueryClientProvider>
      </MotionProvider>
    </ThemeProvider>
  );
}
