"use client";

import * as React from "react";

export type NetworkState = "online" | "unstable" | "offline";

export function useNetwork() {
  const [state, setState] = React.useState<NetworkState>("online");
  const [online, setOnline] = React.useState(true);
  const [lastPing, setLastPing] = React.useState<number | null>(null);

  React.useEffect(() => {
    let failed = 0;
    const ping = async () => {
      if (!navigator.onLine) {
        setOnline(false);
        setState("offline");
        return;
      }
      try {
        const res = await fetch(`/api/time?t=${Date.now()}`, { cache: "no-store" });
        if (!res.ok) throw new Error("ping failed");
        failed = 0;
        setOnline(true);
        setState("online");
        setLastPing(Date.now());
      } catch {
        failed++;
        setOnline(false);
        setState(failed >= 2 ? "offline" : "unstable");
      }
    };
    const onOnline = () => void ping();
    const onOffline = () => {
      setOnline(false);
      setState("offline");
    };
    void ping();
    const timer = window.setInterval(ping, 12_000);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  return { state, online, lastPing };
}
