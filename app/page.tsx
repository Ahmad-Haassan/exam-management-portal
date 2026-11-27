import Link from "next/link";
import {
  ArrowRight,
  CloudOff,
  Fingerprint,
  History,
  Scale,
  ShieldCheck,
  Wifi,
} from "lucide-react";
import { Badge, Button, Card } from "@/components/ui";

const features = [
  {
    icon: CloudOff,
    title: "Survives the disconnect",
    body: "Answers are written locally first, synced by sequence, and checked against the server clock — never the device clock.",
  },
  {
    icon: Scale,
    title: "Fair by construction",
    body: "Blueprint quotas give every paper the same difficulty mix. A published seed lets anyone regenerate and audit it.",
  },
  {
    icon: History,
    title: "Evidence, not verdicts",
    body: "Every save and reconnect is hash-chained and signed. Disputes are resolved against a timeline, not a guess.",
  },
  {
    icon: Fingerprint,
    title: "Indicators, not proof",
    body: "Tab blur and fullscreen exits are logged as soft signals. No camera, no screen recording, no automatic failure.",
  },
];

export default function Home() {
  return (
    <main className="min-h-screen overflow-hidden">
      <header className="no-print mx-auto flex h-20 max-w-6xl items-center justify-between px-6">
        <div className="flex items-center gap-2">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-ink font-bold text-white">SE</div>
          <span className="font-serif text-lg font-bold">Secure Exam</span>
        </div>
        <div className="flex gap-2">
          <Link href="/login">
            <Button variant="ghost" size="sm">Sign in</Button>
          </Link>
          <Link href="/register">
            <Button size="sm">Create account</Button>
          </Link>
        </div>
      </header>

      <section className="relative mx-auto max-w-6xl px-6 pb-16 pt-16 lg:pt-24">
        <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-teal/10 blur-3xl" />
        <div className="relative max-w-3xl animate-fade-up">
          <Badge tone="teal" className="mb-5">Built for real exam rooms</Badge>
          <h1 className="font-serif text-4xl font-bold leading-[1.08] tracking-tight sm:text-6xl">
            An exam your examiners can <span className="text-teal">defend</span>,
            <br /> and students can <span className="text-saffron">trust</span>.
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-ink-soft">
            Even when the internet fails. Answers survive offline, every record is signed, and disputes are
            answered with an evidence timeline — not an opinion.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/register">
              <Button size="lg" variant="teal">
                Start as a candidate <ArrowRight size={16} />
              </Button>
            </Link>
            <Link href="/login">
              <Button size="lg" variant="outline">Examiner sign in</Button>
            </Link>
          </div>
          <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-xs text-ink-muted">
            <span className="flex items-center gap-1.5"><Wifi size={14} /> Server-authoritative timer</span>
            <span className="flex items-center gap-1.5"><ShieldCheck size={14} /> Hash-chained records</span>
            <span className="flex items-center gap-1.5"><Fingerprint size={14} /> Privacy-first integrity</span>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-24">
        <div className="grid gap-4 sm:grid-cols-2">
          {features.map((feature) => (
            <Card key={feature.title} className="animate-fade-up p-6">
              <div className="mb-4 grid h-10 w-10 place-items-center rounded-xl bg-teal/10 text-teal">
                <feature.icon size={20} />
              </div>
              <h3 className="font-serif text-lg font-semibold">{feature.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">{feature.body}</p>
            </Card>
          ))}
        </div>
      </section>

      <footer className="no-print border-t border-paper-line py-8 text-center text-xs text-ink-muted">
        Secure Examination Management System · Local-first demo mode · No camera or screen data collected
      </footer>
    </main>
  );
}
