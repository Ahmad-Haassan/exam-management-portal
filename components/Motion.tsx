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

export function ConstellationBackground() {
  const prefersReduced = useReducedMotion();
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);

  React.useEffect(() => {
    if (prefersReduced || typeof window === "undefined") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    type Node = { x: number; y: number; vx: number; vy: number; r: number };

    let width = window.innerWidth;
    let height = window.innerHeight;
    let nodes: Node[] = [];
    const mouse = { x: -9999, y: -9999, active: false };

    const initNodes = () => {
      const count = Math.min(58, Math.max(26, Math.floor((width * height) / 26000)));
      nodes = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.35,
        vy: (Math.random() - 0.5) * 0.35,
        r: 1.5 + Math.random() * 1.4,
      }));
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      initNodes();
    };
    resize();

    const onMove = (e: PointerEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.active = true;
    };
    const onLeave = () => {
      mouse.active = false;
    };

    let rafId = 0;
    const maxLink = 135;
    const mouseLink = 175;

    const tick = () => {
      rafId = window.requestAnimationFrame(tick);

      if (window.location.pathname.startsWith("/candidate/attempts/")) {
        ctx.clearRect(0, 0, width, height);
        return;
      }

      ctx.clearRect(0, 0, width, height);
      const isDark = document.documentElement.classList.contains("dark");
      const nodeColor = isDark ? "45, 212, 191" : "15, 118, 110";
      const accentColor = isDark ? "251, 191, 36" : "217, 119, 6";

      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        n.x += n.vx;
        n.y += n.vy;

        if (n.x < 0 || n.x > width) n.vx *= -1;
        if (n.y < 0 || n.y > height) n.vy *= -1;

        // Subtle attraction toward cursor when close
        if (mouse.active) {
          const dx = mouse.x - n.x;
          const dy = mouse.y - n.y;
          const dist = Math.hypot(dx, dy);
          if (dist < mouseLink && dist > 1) {
            const alpha = (1 - dist / mouseLink) * (isDark ? 0.32 : 0.24);
            ctx.strokeStyle = `rgba(${accentColor}, ${alpha})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(n.x, n.y);
            ctx.lineTo(mouse.x, mouse.y);
            ctx.stroke();
          }
        }

        // Connect nearby nodes into a crisp geometric mesh
        for (let j = i + 1; j < nodes.length; j++) {
          const m = nodes[j];
          const dx = n.x - m.x;
          const dy = n.y - m.y;
          const dist = Math.hypot(dx, dy);
          if (dist < maxLink) {
            const alpha = (1 - dist / maxLink) * (isDark ? 0.2 : 0.14);
            ctx.strokeStyle = `rgba(${nodeColor}, ${alpha})`;
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.moveTo(n.x, n.y);
            ctx.lineTo(m.x, m.y);
            ctx.stroke();
          }
        }

        ctx.fillStyle = `rgba(${nodeColor}, ${isDark ? 0.42 : 0.3})`;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    rafId = window.requestAnimationFrame(tick);
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("mouseleave", onLeave);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("mouseleave", onLeave);
    };
  }, [prefersReduced]);

  if (prefersReduced) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="no-print pointer-events-none fixed inset-0 z-0"
    />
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
