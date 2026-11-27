"use client";

import * as React from "react";
import type { PublicUser } from "@/lib/shared/types";
import { api, post } from "./api";

type AuthContextValue = {
  user: PublicUser | null;
  loading: boolean;
  refresh: () => Promise<void>;
  login: (email: string, password: string) => Promise<PublicUser>;
  register: (name: string, email: string, password: string) => Promise<PublicUser>;
  logout: () => Promise<void>;
  savePrefs: (prefs: PublicUser["prefs"]) => Promise<void>;
};

const AuthContext = React.createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<PublicUser | null>(null);
  const [loading, setLoading] = React.useState(true);

  const refresh = React.useCallback(async () => {
    try {
      const data = await api<{ user: PublicUser | null }>("/api/me");
      setUser(data.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void refresh();
  }, [refresh]);

  const value = React.useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      refresh,
      login: async (email, password) => {
        const data = await post<{ user: PublicUser }>("/api/auth/login", { email, password });
        setUser(data.user);
        return data.user;
      },
      register: async (name, email, password) => {
        const data = await post<{ user: PublicUser }>("/api/auth/register", { name, email, password });
        setUser(data.user);
        return data.user;
      },
      logout: async () => {
        await post("/api/auth/logout");
        setUser(null);
      },
      savePrefs: async (prefs) => {
        const data = await post<{ user: PublicUser }>("/api/me/prefs", prefs);
        setUser(data.user);
      },
    }),
    [user, loading, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
