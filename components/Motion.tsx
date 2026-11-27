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

export function MatrixBackground() {
  const prefersReduced = useReducedMotion();
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);

  React.useEffect(() => {
    if (prefersReduced || typeof window === "undefined") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const chars = "0123456789ABCDEF∑∫πλΔΣΩ<>[]{}=+-*/";
    const fontSize = 15;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let columns = Math.ceil(width / fontSize);
    let drops: number[] = [];

    const initDrops = () => {
      columns = Math.ceil(width / fontSize);
      drops = Array.from({ length: columns }, () => Math.random() * -40);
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
      initDrops();
    };
    resize();

    let rafId = 0;
    let lastFrame = 0;
    const frameInterval = 52; // ~19fps classic Matrix cadence, low CPU

    const draw = (time: number) => {
      rafId = window.requestAnimationFrame(draw);
      if (time - lastFrame < frameInterval) return;
      lastFrame = time;

      if (window.location.pathname.startsWith("/candidate/attempts/")) {
        ctx.clearRect(0, 0, width, height);
        return;
      }

      const isDark = document.documentElement.classList.contains("dark");
      ctx.fillStyle = isDark ? "rgba(15, 23, 42, 0.14)" : "rgba(247, 244, 237, 0.16)";
      ctx.fillRect(0, 0, width, height);

      ctx.font = `600 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;

      for (let i = 0; i < drops.length; i++) {
        const y = drops[i] * fontSize;
        if (y >= 0 && y < height + fontSize) {
          const char = chars[Math.floor(Math.random() * chars.length)];
          const isHead = Math.random() > 0.88;
          ctx.fillStyle = isDark
            ? isHead
              ? "rgba(94, 234, 212, 0.55)"
              : "rgba(45, 212, 191, 0.24)"
            : isHead
              ? "rgba(15, 118, 110, 0.42)"
              : "rgba(15, 118, 110, 0.16)";
          ctx.fillText(char, i * fontSize, y);
        }

        if (y > height && Math.random() > 0.975) {
          drops[i] = 0;
        }
        drops[i] += 0.85;
      }
    };

    rafId = window.requestAnimationFrame(draw);
    window.addEventListener("resize", resize);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, [prefersReduced]);

  if (prefersReduced) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="no-print pointer-events-none fixed inset-0 z-0 opacity-90"
    />
  );
}

export function CursorMotion() {
  const prefersReduced = useReducedMotion();
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);

  React.useEffect(() => {
    if (prefersReduced || typeof window === "undefined") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    type SmokePuff = {
      x: number;
      y: number;
      vx: number;
      vy: number;
      radius: number;
      grow: number;
      life: number;
      maxLife: number;
      alpha: number;
      color: [number, number, number];
      wobble: number;
      wobbleSpeed: number;
    };

    const palette: Array<[number, number, number]> = [
      [15, 118, 110], // teal
      [20, 148, 136], // soft emerald-teal
      [217, 119, 6],  // saffron wisp
      [51, 65, 92],   // ink mist
    ];

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const puffs: SmokePuff[] = [];
    let rafId: number | null = null;
    let lastX: number | null = null;
    let lastY: number | null = null;

    const isExamRoom = () => window.location.pathname.startsWith("/candidate/attempts/");

    const spawnPuff = (x: number, y: number, vxBase = 0, vyBase = 0, burst = false) => {
      if (puffs.length > 140) puffs.shift();
      const color = palette[Math.floor(Math.random() * palette.length)];
      puffs.push({
        x: x + (Math.random() - 0.5) * (burst ? 14 : 6),
        y: y + (Math.random() - 0.5) * (burst ? 14 : 6),
        vx: vxBase * 0.14 + (Math.random() - 0.5) * (burst ? 1.6 : 0.7),
        vy: vyBase * 0.14 - (0.35 + Math.random() * (burst ? 1.2 : 0.65)),
        radius: burst ? 14 + Math.random() * 14 : 10 + Math.random() * 12,
        grow: burst ? 1.35 + Math.random() * 0.7 : 0.9 + Math.random() * 0.65,
        life: 0,
        maxLife: burst ? 44 + Math.random() * 20 : 38 + Math.random() * 22,
        alpha: burst ? 0.24 : 0.17,
        color,
        wobble: Math.random() * Math.PI * 2,
        wobbleSpeed: 0.05 + Math.random() * 0.05,
      });
    };

    const tick = () => {
      ctx.clearRect(0, 0, width, height);
      for (let i = puffs.length - 1; i >= 0; i--) {
        const p = puffs[i];
        p.life += 1;
        if (p.life >= p.maxLife) {
          puffs.splice(i, 1);
          continue;
        }
        p.wobble += p.wobbleSpeed;
        p.x += p.vx + Math.sin(p.wobble) * 0.45;
        p.y += p.vy;
        p.vx *= 0.97;
        p.vy *= 0.985;
        p.radius += p.grow;

        const progress = p.life / p.maxLife;
        const fade = Math.pow(1 - progress, 1.55) * p.alpha;
        const [r, g, b] = p.color;

        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.radius);
        grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${fade})`);
        grad.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, ${fade * 0.45})`);
        grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      if (puffs.length > 0) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = null;
      }
    };

    const ensureLoop = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (isExamRoom()) return;
      const x = e.clientX;
      const y = e.clientY;
      if (lastX === null || lastY === null) {
        lastX = x;
        lastY = y;
      }
      const dx = x - lastX;
      const dy = y - lastY;
      const dist = Math.hypot(dx, dy);
      const steps = Math.min(Math.max(1, Math.floor(dist / 10)), 8);
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        spawnPuff(lastX + dx * t, lastY + dy * t, dx / steps, dy / steps, false);
      }
      lastX = x;
      lastY = y;
      ensureLoop();
    };

    const onPointerDown = (e: PointerEvent) => {
      if (isExamRoom()) return;
      for (let i = 0; i < 6; i++) {
        spawnPuff(e.clientX, e.clientY, 0, 0, true);
      }
      ensureLoop();
    };

    const onLeave = () => {
      lastX = null;
      lastY = null;
    };

    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    document.addEventListener("mouseleave", onLeave);

    return () => {
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("mouseleave", onLeave);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [prefersReduced]);

  if (prefersReduced) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="no-print pointer-events-none fixed inset-0 z-[55]"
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
