"use client";

import * as React from "react";
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";

export const EASE_OUT = [0.22, 1, 0.36, 1] as const;

export function MotionProvider({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={{ ease: EASE_OUT, duration: 0.32 }}>
      {children}
    </MotionConfig>
  );
}

export function ScrollProgressBar() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 180, damping: 28, restDelta: 0.001 });
  return (
    <motion.div
      style={{ scaleX }}
      className="no-print fixed inset-x-0 top-0 z-50 h-[3px] origin-left bg-gradient-to-r from-teal via-emerald-500 to-saffron"
    />
  );
}

export function PageTransition({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.38, ease: EASE_OUT }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerList({
  children,
  className,
  stagger = 0.07,
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  stagger?: number;
  delay?: number;
}) {
  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: stagger,
            delayChildren: delay,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 18 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.48, ease: EASE_OUT },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function ScrollReveal({
  children,
  className,
  delay = 0,
  y = 28,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y, scale: 0.98 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.55, delay, ease: EASE_OUT }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function Magnetic({
  children,
  strength = 0.24,
  className,
}: {
  children: React.ReactNode;
  strength?: number;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();
  const ref = React.useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 260, damping: 18, mass: 0.4 });
  const springY = useSpring(y, { stiffness: 260, damping: 18, mass: 0.4 });

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (prefersReduced || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
    x.set(dx);
    y.set(dy);
  };

  const handleLeave = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <motion.div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={prefersReduced ? undefined : { x: springX, y: springY }}
      className={className ? `inline-block ${className}` : "inline-block"}
    >
      {children}
    </motion.div>
  );
}

export function SpotlightCard({
  children,
  className = "",
  spotlightColor = "rgba(15, 118, 110, 0.14)",
}: {
  children: React.ReactNode;
  className?: string;
  spotlightColor?: string;
}) {
  const prefersReduced = useReducedMotion();
  const mouseX = useMotionValue(-300);
  const mouseY = useMotionValue(-300);
  const [touched, setTouched] = React.useState(false);

  const updatePointer = (clientX: number, clientY: number, el: HTMLDivElement) => {
    if (prefersReduced) return;
    const rect = el.getBoundingClientRect();
    mouseX.set(clientX - rect.left);
    mouseY.set(clientY - rect.top);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    updatePointer(e.clientX, e.clientY, e.currentTarget);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    updatePointer(e.clientX, e.clientY, e.currentTarget);
    setTouched(true);
  };

  const handlePointerLeave = () => {
    mouseX.set(-300);
    mouseY.set(-300);
    setTouched(false);
  };

  const background = useMotionTemplate`radial-gradient(360px circle at ${mouseX}px ${mouseY}px, ${spotlightColor}, transparent 75%)`;

  return (
    <motion.div
      onPointerMove={handlePointerMove}
      onPointerDown={handlePointerDown}
      onPointerUp={() => setTouched(false)}
      onPointerCancel={() => setTouched(false)}
      onPointerLeave={handlePointerLeave}
      whileHover={prefersReduced ? undefined : { y: -4 }}
      whileTap={prefersReduced ? undefined : { scale: 0.985 }}
      transition={{ type: "spring", stiffness: 340, damping: 24 }}
      className={`card group relative overflow-hidden hover:border-teal/40 hover:shadow-lift ${className}`}
    >
      <motion.div
        aria-hidden="true"
        style={{ background }}
        className={`pointer-events-none absolute -inset-px rounded-2xl transition-opacity duration-300 ${
          touched ? "opacity-100" : "opacity-0 group-hover:opacity-100"
        }`}
      />
      <div className="relative z-10 h-full">{children}</div>
    </motion.div>
  );
}

export function CursorMotion() {
  const prefersReduced = useReducedMotion();
  const [enabled, setEnabled] = React.useState(false);
  const [visible, setVisible] = React.useState(false);
  const [interactive, setInteractive] = React.useState(false);
  const [pressed, setPressed] = React.useState(false);

  const rawX = useMotionValue(-200);
  const rawY = useMotionValue(-200);

  const ringX = useSpring(rawX, { stiffness: 360, damping: 28, mass: 0.45 });
  const ringY = useSpring(rawY, { stiffness: 360, damping: 28, mass: 0.45 });

  const auraX = useSpring(rawX, { stiffness: 120, damping: 26, mass: 0.9 });
  const auraY = useSpring(rawY, { stiffness: 120, damping: 26, mass: 0.9 });

  React.useEffect(() => {
    if (prefersReduced || typeof window === "undefined") return;
    if (!window.matchMedia("(pointer: fine)").matches) return;
    setEnabled(true);

    const isExamRoom = () => window.location.pathname.startsWith("/candidate/attempts/");

    const onMove = (e: MouseEvent) => {
      if (isExamRoom()) {
        setVisible(false);
        return;
      }
      rawX.set(e.clientX);
      rawY.set(e.clientY);
      setVisible(true);
      const target = e.target as HTMLElement | null;
      setInteractive(
        Boolean(target?.closest("a, button, [role='button'], input, select, textarea, label, .card-interactive")),
      );
    };

    const onDown = () => setPressed(true);
    const onUp = () => setPressed(false);
    const onLeave = () => setVisible(false);

    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("mousedown", onDown, { passive: true });
    window.addEventListener("mouseup", onUp, { passive: true });
    document.addEventListener("mouseleave", onLeave);

    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("mouseup", onUp);
      document.removeEventListener("mouseleave", onLeave);
    };
  }, [prefersReduced, rawX, rawY]);

  if (!enabled || prefersReduced) return null;

  return (
    <div aria-hidden="true" className="no-print pointer-events-none fixed inset-0 z-[55] overflow-hidden">
      {/* Soft ambient radial aura trailing behind cursor */}
      <motion.div
        style={{ x: auraX, y: auraY }}
        animate={{ opacity: visible ? 1 : 0, scale: interactive ? 1.15 : 1 }}
        transition={{ duration: 0.25, ease: EASE_OUT }}
        className="absolute -left-28 -top-28 h-56 w-56 rounded-full bg-gradient-to-br from-teal/15 via-emerald-400/10 to-saffron/15 blur-2xl"
      />
      {/* Snappy spring ring that expands on interactive elements */}
      <motion.div
        style={{ x: ringX, y: ringY }}
        animate={{
          opacity: visible ? (interactive ? 0.9 : 0.55) : 0,
          scale: pressed ? 0.72 : interactive ? 1.55 : 1,
        }}
        transition={{ type: "spring", stiffness: 360, damping: 24 }}
        className={`absolute -left-4 -top-4 h-8 w-8 rounded-full border transition-colors duration-200 ${
          interactive ? "border-teal bg-teal/10" : "border-ink/40 dark:border-slate-300/40"
        }`}
      />
      {/* Zero-lag precision center dot */}
      <motion.div
        style={{ x: rawX, y: rawY }}
        animate={{
          opacity: visible ? (interactive ? 0.35 : 0.85) : 0,
          scale: pressed ? 1.4 : 1,
        }}
        transition={{ duration: 0.14 }}
        className="absolute -left-1 -top-1 h-2 w-2 rounded-full bg-teal"
      />
    </div>
  );
}

export function TouchRippleOverlay() {
  const prefersReduced = useReducedMotion();
  const [pulses, setPulses] = React.useState<Array<{ id: number; x: number; y: number }>>([]);

  React.useEffect(() => {
    if (prefersReduced) return;
    const onPointerDown = (e: PointerEvent) => {
      if (typeof window !== "undefined" && window.location.pathname.startsWith("/candidate/attempts/")) {
        return;
      }
      const id = Date.now() + Math.random();
      setPulses((prev) => [...prev.slice(-4), { id, x: e.clientX, y: e.clientY }]);
      window.setTimeout(() => {
        setPulses((prev) => prev.filter((p) => p.id !== id));
      }, 500);
    };
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    return () => window.removeEventListener("pointerdown", onPointerDown);
  }, [prefersReduced]);

  if (prefersReduced) return null;

  return (
    <div aria-hidden="true" className="no-print pointer-events-none fixed inset-0 z-[60] overflow-hidden">
      <AnimatePresence>
        {pulses.map((p) => (
          <motion.span
            key={p.id}
            initial={{ opacity: 0.45, scale: 0.2 }}
            animate={{ opacity: 0, scale: 1.8 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.46, ease: EASE_OUT }}
            style={{ left: p.x - 20, top: p.y - 20 }}
            className="absolute h-10 w-10 rounded-full border-2 border-teal/60 bg-teal/10"
          />
        ))}
      </AnimatePresence>
    </div>
  );
}

export function ParallaxLayer({
  children,
  offset = 36,
  className,
}: {
  children: React.ReactNode;
  offset?: number;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();
  const ref = React.useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const y = useTransform(scrollYProgress, [0, 1], [offset, -offset]);

  return (
    <div ref={ref} className={className}>
      <motion.div style={prefersReduced ? undefined : { y }}>{children}</motion.div>
    </div>
  );
}

export function AnimatedNumber({
  value,
  suffix = "",
  prefix = "",
  decimals = 0,
  className,
}: {
  value: number;
  suffix?: string;
  prefix?: string;
  decimals?: number;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();
  const motionVal = useMotionValue(prefersReduced ? value : 0);
  const spring = useSpring(motionVal, { stiffness: 110, damping: 20, mass: 0.8 });
  const display = useTransform(spring, (latest) =>
    decimals > 0 ? latest.toFixed(decimals) : Math.round(latest).toLocaleString(),
  );

  React.useEffect(() => {
    motionVal.set(value);
  }, [motionVal, value]);

  if (prefersReduced) {
    const formatted = decimals > 0 ? value.toFixed(decimals) : Math.round(value).toLocaleString();
    return (
      <span className={className}>
        {prefix}
        {formatted}
        {suffix}
      </span>
    );
  }

  return (
    <span className={className}>
      {prefix}
      <motion.span>{display}</motion.span>
      {suffix}
    </span>
  );
}

export function Crossfade({
  id,
  children,
  className,
  duration = 0.2,
}: {
  id: string | number;
  children: React.ReactNode;
  className?: string;
  duration?: number;
}) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={id}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration, ease: EASE_OUT }}
        className={className}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

export function ShakeBox({
  trigger,
  children,
  className,
}: {
  trigger: number;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      key={trigger}
      animate={trigger > 0 ? { x: [0, -8, 8, -6, 6, -3, 3, 0] } : undefined}
      transition={{ duration: 0.38, ease: "easeInOut" }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
