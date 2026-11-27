"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  CloudOff,
  FileCheck2,
  Fingerprint,
  History,
  Lock,
  RefreshCw,
  Scale,
  ShieldCheck,
  Sparkles,
  Wifi,
  WifiOff,
} from "lucide-react";
import {
  EASE_OUT,
  Magnetic,
  ParallaxLayer,
  ScrollProgressBar,
  ScrollReveal,
  SpotlightCard,
  StaggerItem,
  StaggerList,
} from "./Motion";
import { Badge, Button } from "./ui";

const workflowSteps = [
  {
    id: "blueprint",
    num: "01",
    label: "Author & Blueprint",
    title: "Balanced papers generated from a deterministic seed",
    body: "Define difficulty quotas across topics once. Every candidate receives an equivalent paper, and the published seed lets any auditor reproduce the exact draw.",
    metrics: [
      { k: "Difficulty quota", v: "30% Easy · 50% Med · 20% Hard" },
      { k: "Audit seed", v: "seed_9f4b2c8e" },
      { k: "Equivalence", v: "100% blueprint-matched" },
    ],
  },
  {
    id: "room",
    num: "02",
    label: "Offline-First Room",
    title: "Keep writing even when the campus Wi-Fi drops",
    body: "Answers commit to IndexedDB immediately with monotonic sequence numbers. When connectivity returns, queued writes flush in order against the server clock.",
    metrics: [
      { k: "Local commit", v: "< 4ms IndexedDB write" },
      { k: "Clock authority", v: "Server-signed deadline" },
      { k: "Data loss", v: "Zero on disconnect" },
    ],
  },
  {
    id: "chain",
    num: "03",
    label: "Hash-Chained Audit",
    title: "Every save and reconnect becomes tamper-evident",
    body: "Each receipt hashes the previous digest, payload, and server timestamp. Any post-hoc edit breaks the chain immediately — turning disputes into verifiable timelines.",
    metrics: [
      { k: "Digest chain", v: "SHA-256 linked receipts" },
      { k: "Soft signals", v: "Tab blur · fullscreen only" },
      { k: "Privacy", v: "No webcam or screen capture" },
    ],
  },
  {
    id: "verify",
    num: "04",
    label: "Public Verification",
    title: "Defend results with a scannable verification code",
    body: "Every published result issues a minimal public verification link and QR code showing score band and intact hash-chain status — without exposing private answers.",
    metrics: [
      { k: "Receipt URL", v: "/verify/VRF-84A2C" },
      { k: "Chain check", v: "Intact · 42 records" },
      { k: "PDF report", v: "Signed & printable" },
    ],
  },
];

function InteractiveIntegrityPreview() {
  const [offline, setOffline] = React.useState(false);
  const [seq, setSeq] = React.useState(14);
  const [events, setEvents] = React.useState<
    Array<{ id: number; label: string; hash: string; state: "synced" | "queued" }>
  >([
    { id: 14, label: "Q08 answer sealed", hash: "a94f…c21e", state: "synced" },
    { id: 13, label: "Q07 answer sealed", hash: "7b21…8d04", state: "synced" },
    { id: 12, label: "Server clock sync", hash: "3e90…11ab", state: "synced" },
  ]);

  const simulateSave = () => {
    const nextSeq = seq + 1;
    setSeq(nextSeq);
    const hex = ((nextSeq * 2654435761) >>> 0).toString(16).padStart(8, "0");
    setEvents((prev) => [
      {
        id: nextSeq,
        label: `Q${String((nextSeq % 12) + 1).padStart(2, "0")} answer ${offline ? "queued locally" : "sealed"}`,
        hash: `${hex.slice(0, 4)}…${hex.slice(4, 8)}`,
        state: offline ? ("queued" as const) : ("synced" as const),
      },
      ...prev.slice(0, 3),
    ]);
  };

  const toggleNetwork = () => {
    setOffline((wasOffline) => {
      if (wasOffline) {
        setEvents((prev) => prev.map((e) => ({ ...e, label: e.label.replace("queued locally", "re-synced"), state: "synced" as const })));
      }
      return !wasOffline;
    });
  };

  const queuedCount = events.filter((e) => e.state === "queued").length;

  return (
    <div className="relative">
      <div className="pointer-events-none absolute -inset-4 rounded-3xl bg-gradient-to-br from-teal/15 via-transparent to-saffron/15 blur-2xl" />
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.65, delay: 0.18, ease: EASE_OUT }}
        className="card relative overflow-hidden border-ink/10 p-5 shadow-lift"
      >
        <div className="flex items-center justify-between border-b border-paper-line pb-3">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              <span
                className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${
                  offline ? "bg-amber-500" : "bg-emerald-500"
                }`}
              />
              <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${offline ? "bg-amber-600" : "bg-emerald-600"}`} />
            </span>
            <span className="text-xs font-semibold uppercase tracking-wider text-ink-soft">
              Live Integrity Ledger
            </span>
          </div>
          <Badge tone={offline ? "amber" : "green"}>
            {offline ? <WifiOff size={11} /> : <Wifi size={11} />}
            {offline ? `Offline · ${queuedCount} queued` : "Server Synced"}
          </Badge>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <div className="rounded-xl bg-ink/[0.03] p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">Server timer</p>
            <p className="mt-1 flex items-center gap-1.5 font-mono text-base font-bold text-ink">
              <Clock size={14} className="text-teal" /> 44:18
            </p>
          </div>
          <div className="rounded-xl bg-ink/[0.03] p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">Chain head</p>
            <p className="mt-1 flex items-center gap-1.5 font-mono text-base font-bold text-teal">
              <Lock size={13} /> #{seq}
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-2">
          <AnimatePresence initial={false}>
            {events.map((ev) => (
              <motion.div
                key={ev.id}
                layout
                initial={{ opacity: 0, y: -12, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.28, ease: EASE_OUT }}
                className="flex items-center justify-between rounded-xl border border-paper-line bg-paper/60 px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-2">
                  <CheckCircle2
                    size={14}
                    className={ev.state === "queued" ? "text-saffron" : "text-teal"}
                  />
                  <span className="font-medium text-ink">{ev.label}</span>
                </div>
                <span className="font-mono text-[11px] text-ink-muted">{ev.hash}</span>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        <div className="mt-4 flex flex-wrap gap-2 border-t border-paper-line pt-3">
          <Button size="sm" variant="teal" onClick={simulateSave} className="flex-1">
            <Sparkles size={13} /> Save answer
          </Button>
          <Button size="sm" variant="outline" onClick={toggleNetwork} className="flex-1">
            <RefreshCw size={13} /> {offline ? "Reconnect" : "Drop Wi-Fi"}
          </Button>
        </div>
      </motion.div>
    </div>
  );
}

export function LandingShowcase() {
  const [activeStep, setActiveStep] = React.useState(workflowSteps[0].id);
  const currentStep = workflowSteps.find((s) => s.id === activeStep) ?? workflowSteps[0];

  return (
    <main className="relative min-h-screen overflow-x-clip">
      <ScrollProgressBar />

      {/* Top Navigation */}
      <motion.header
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: EASE_OUT }}
        className="no-print sticky top-0 z-40 border-b border-paper-line/70 bg-paper/80 backdrop-blur-md"
      >
        <div className="mx-auto flex h-18 max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/" className="group flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-ink font-bold text-white transition-transform duration-200 group-hover:scale-105">
              SE
            </div>
            <span className="font-serif text-lg font-bold tracking-tight">Secure Exam</span>
          </Link>
          <div className="flex items-center gap-2">
            <Link href="/login">
              <Button variant="ghost" size="sm">Sign in</Button>
            </Link>
            <Magnetic strength={0.18}>
              <Link href="/register">
                <Button size="sm" variant="primary">Create account</Button>
              </Link>
            </Magnetic>
          </div>
        </div>
      </motion.header>

      {/* Split Editorial Hero */}
      <section className="relative mx-auto max-w-6xl px-6 pb-20 pt-14 lg:pb-28 lg:pt-20">
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 animate-float-slow rounded-full bg-teal/15 blur-3xl" />
        <div className="pointer-events-none absolute -left-24 top-40 h-72 w-72 animate-float-slow rounded-full bg-saffron/12 blur-3xl [animation-delay:-4s]" />

        <div className="relative grid items-center gap-12 lg:grid-cols-[1.15fr_0.85fr]">
          <StaggerList stagger={0.08}>
            <StaggerItem>
              <Badge tone="teal" className="mb-5">
                <span className="h-1.5 w-1.5 animate-pulse-soft rounded-full bg-teal" />
                Built for real exam rooms
              </Badge>
            </StaggerItem>
            <StaggerItem>
              <h1 className="font-serif text-4xl font-bold leading-[1.06] tracking-tight sm:text-6xl">
                An exam your examiners can{" "}
                <span className="relative inline-block text-teal">
                  defend
                  <motion.span
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: 0.7, delay: 0.45, ease: EASE_OUT }}
                    className="absolute -bottom-1 left-0 h-[3px] w-full origin-left rounded-full bg-teal/40"
                  />
                </span>
                ,<br /> and students can{" "}
                <span className="relative inline-block text-saffron">
                  trust
                  <motion.span
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: 0.7, delay: 0.65, ease: EASE_OUT }}
                    className="absolute -bottom-1 left-0 h-[3px] w-full origin-left rounded-full bg-saffron/40"
                  />
                </span>
                .
              </h1>
            </StaggerItem>
            <StaggerItem>
              <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-soft">
                Even when the internet fails. Answers survive offline, every record is hash-chained, and disputes are
                answered with an evidence timeline — not an opinion.
              </p>
            </StaggerItem>
            <StaggerItem>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Magnetic strength={0.2}>
                  <Link href="/register">
                    <Button size="lg" variant="teal" className="group shadow-md">
                      Start as a candidate
                      <ArrowRight size={16} className="transition-transform duration-200 group-hover:translate-x-1" />
                    </Button>
                  </Link>
                </Magnetic>
                <Magnetic strength={0.14}>
                  <Link href="/login">
                    <Button size="lg" variant="outline">Examiner sign in</Button>
                  </Link>
                </Magnetic>
              </div>
            </StaggerItem>
            <StaggerItem>
              <div className="mt-9 flex flex-wrap gap-x-6 gap-y-2 text-xs text-ink-muted">
                <span className="flex items-center gap-1.5"><Wifi size={14} className="text-teal" /> Server-authoritative timer</span>
                <span className="flex items-center gap-1.5"><ShieldCheck size={14} className="text-teal" /> Hash-chained records</span>
                <span className="flex items-center gap-1.5"><Fingerprint size={14} className="text-teal" /> Privacy-first integrity</span>
              </div>
            </StaggerItem>
          </StaggerList>

          <ParallaxLayer offset={24}>
            <InteractiveIntegrityPreview />
          </ParallaxLayer>
        </div>
      </section>

      {/* Bento Feature Showcase with Spotlight Cards */}
      <section className="mx-auto max-w-6xl px-6 pb-24">
        <ScrollReveal className="mb-10 max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-teal">Core guarantees</p>
          <h2 className="mt-2 font-serif text-3xl font-bold tracking-tight sm:text-4xl">
            Engineered for unstable networks and high-stakes fairness.
          </h2>
        </ScrollReveal>

        <div className="grid gap-5 md:grid-cols-12">
          <ScrollReveal delay={0.04} className="md:col-span-7">
            <SpotlightCard className="h-full p-7">
              <div className="mb-4 flex items-center justify-between">
                <div className="grid h-11 w-11 place-items-center rounded-xl bg-teal/10 text-teal transition-transform duration-200 group-hover:scale-110">
                  <CloudOff size={21} />
                </div>
                <Badge tone="teal">IndexedDB + Sequence Sync</Badge>
              </div>
              <h3 className="font-serif text-xl font-semibold">Survives the disconnect</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                Answers are written locally first, synced by monotonic sequence, and checked against the server clock — never the device clock.
              </p>
              <div className="mt-5 flex items-center gap-2 rounded-xl border border-paper-line bg-paper/70 px-3.5 py-2.5 text-xs">
                <span className="h-2 w-2 animate-pulse-soft rounded-full bg-teal" />
                <span className="font-mono text-ink-soft">local_seq #18 → server_ack 200 OK</span>
              </div>
            </SpotlightCard>
          </ScrollReveal>

          <ScrollReveal delay={0.1} className="md:col-span-5">
            <SpotlightCard spotlightColor="rgba(217, 119, 6, 0.14)" className="h-full p-7">
              <div className="mb-4 grid h-11 w-11 place-items-center rounded-xl bg-saffron/15 text-saffron transition-transform duration-200 group-hover:scale-110">
                <Scale size={21} />
              </div>
              <h3 className="font-serif text-xl font-semibold">Fair by construction</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                Blueprint quotas give every paper the exact same difficulty mix. A published seed lets anyone regenerate and audit it.
              </p>
              <div className="mt-5 flex gap-1.5">
                <span className="h-2 flex-[3] rounded-full bg-teal/70" />
                <span className="h-2 flex-[5] rounded-full bg-ink/70" />
                <span className="h-2 flex-[2] rounded-full bg-saffron/80" />
              </div>
            </SpotlightCard>
          </ScrollReveal>

          <ScrollReveal delay={0.14} className="md:col-span-5">
            <SpotlightCard className="h-full p-7">
              <div className="mb-4 grid h-11 w-11 place-items-center rounded-xl bg-ink/10 text-ink transition-transform duration-200 group-hover:scale-110">
                <History size={21} />
              </div>
              <h3 className="font-serif text-xl font-semibold">Evidence, not verdicts</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                Every save and reconnect is hash-chained and signed. Disputes are resolved against an immutable timeline, not a guess.
              </p>
            </SpotlightCard>
          </ScrollReveal>

          <ScrollReveal delay={0.2} className="md:col-span-7">
            <SpotlightCard spotlightColor="rgba(15, 118, 110, 0.14)" className="h-full p-7">
              <div className="mb-4 flex items-center justify-between">
                <div className="grid h-11 w-11 place-items-center rounded-xl bg-teal/10 text-teal transition-transform duration-200 group-hover:scale-110">
                  <Fingerprint size={21} />
                </div>
                <Badge tone="neutral">Zero Surveillance</Badge>
              </div>
              <h3 className="font-serif text-xl font-semibold">Indicators, not proof</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                Tab blur and fullscreen exits are logged as calm soft signals for human review. No webcam surveillance, no screen recording, no automatic failure.
              </p>
            </SpotlightCard>
          </ScrollReveal>
        </div>
      </section>

      {/* Interactive Workflow Showcase */}
      <section className="mx-auto max-w-6xl px-6 pb-24">
        <ScrollReveal>
          <div className="card overflow-hidden p-6 sm:p-10">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-paper-line pb-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-teal">How it works</p>
                <h2 className="mt-2 font-serif text-2xl font-bold sm:text-3xl">Four stages of a defensible exam</h2>
              </div>
              <div className="flex flex-wrap gap-1.5 rounded-xl bg-ink/[0.04] p-1">
                {workflowSteps.map((step) => {
                  const isActive = step.id === activeStep;
                  return (
                    <button
                      key={step.id}
                      onClick={() => setActiveStep(step.id)}
                      className={`relative rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                        isActive ? "text-white" : "text-ink-soft hover:text-ink"
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="workflow-step-pill"
                          transition={{ type: "spring", stiffness: 380, damping: 30 }}
                          className="absolute inset-0 rounded-lg bg-ink shadow-sm"
                        />
                      )}
                      <span className="relative z-10">{step.num} · {step.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={currentStep.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.26, ease: EASE_OUT }}
                className="mt-8 grid items-center gap-8 lg:grid-cols-[1.15fr_0.85fr]"
              >
                <div>
                  <span className="font-mono text-xs font-semibold uppercase tracking-widest text-teal">
                    Stage {currentStep.num}
                  </span>
                  <h3 className="mt-2 font-serif text-2xl font-bold leading-snug">{currentStep.title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-ink-soft">{currentStep.body}</p>
                </div>
                <div className="space-y-2.5 rounded-2xl border border-paper-line bg-paper/70 p-5">
                  {currentStep.metrics.map((m, idx) => (
                    <motion.div
                      key={m.k}
                      initial={{ opacity: 0, x: 10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: idx * 0.06, duration: 0.28, ease: EASE_OUT }}
                      className="flex items-center justify-between rounded-xl bg-paper-card px-3.5 py-2.5 text-xs shadow-sm"
                    >
                      <span className="text-ink-muted">{m.k}</span>
                      <span className="font-mono font-semibold text-ink">{m.v}</span>
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </ScrollReveal>
      </section>

      {/* Editorial Closing CTA */}
      <section className="mx-auto max-w-6xl px-6 pb-20">
        <ScrollReveal>
          <div className="relative overflow-hidden rounded-3xl bg-ink px-8 py-12 text-white shadow-lift sm:px-12">
            <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-teal/30 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-20 left-1/3 h-56 w-56 rounded-full bg-saffron/20 blur-3xl" />
            <div className="relative flex flex-wrap items-center justify-between gap-6">
              <div className="max-w-xl">
                <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-teal-light">
                  <FileCheck2 size={14} /> Ready for live assessment
                </div>
                <h2 className="font-serif text-3xl font-bold leading-tight">
                  Run your next exam with verifiable integrity.
                </h2>
                <p className="mt-2 text-sm text-slate-300">
                  Try the Examiner, Candidate, or Admin workspace right now with built-in demo credentials.
                </p>
              </div>
              <Magnetic strength={0.22}>
                <Link href="/login">
                  <Button size="lg" variant="teal" className="group">
                    Open portal
                    <ArrowRight size={16} className="transition-transform duration-200 group-hover:translate-x-1" />
                  </Button>
                </Link>
              </Magnetic>
            </div>
          </div>
        </ScrollReveal>
      </section>

      <footer className="no-print border-t border-paper-line py-8 text-center text-xs text-ink-muted">
        Secure Examination Management System · Offline-first architecture · No camera or screen data collected
      </footer>
    </main>
  );
}
