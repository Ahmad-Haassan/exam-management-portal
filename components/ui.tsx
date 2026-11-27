"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { clsx, type ClassValue } from "clsx";
import { AnimatePresence, motion } from "framer-motion";
import { twMerge } from "tailwind-merge";
import { EASE_OUT } from "./Motion";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const buttonVariants = cva(
  "relative overflow-hidden inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-all duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal/40 disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100",
  {
    variants: {
      variant: {
        primary: "bg-ink text-white hover:bg-ink-soft shadow-sm",
        teal: "bg-teal text-white hover:bg-teal-dark shadow-sm",
        outline: "border border-paper-line bg-paper-card text-ink hover:border-teal/50",
        ghost: "text-ink-soft hover:bg-ink/5",
        danger: "bg-red-600 text-white hover:bg-red-700",
        saffron: "bg-saffron text-white hover:bg-amber-700",
      },
      size: {
        sm: "px-3 py-1.5 text-xs",
        md: "px-4 py-2.5 text-sm",
        lg: "px-5 py-3 text-sm",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, loading, children, disabled, onPointerDown, ...props }, ref) => {
    const [ripples, setRipples] = React.useState<Array<{ id: number; x: number; y: number; size: number }>>([]);

    const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
      onPointerDown?.(e);
      if (disabled || loading) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const diameter = Math.max(rect.width, rect.height) * 2.1;
      const id = Date.now() + Math.random();
      setRipples((prev) => [
        ...prev.slice(-3),
        { id, x: e.clientX - rect.left, y: e.clientY - rect.top, size: diameter },
      ]);
      window.setTimeout(() => {
        setRipples((prev) => prev.filter((r) => r.id !== id));
      }, 540);
    };

    return (
      <button
        ref={ref}
        onPointerDown={handlePointerDown}
        className={cn(buttonVariants({ variant, size }), className)}
        disabled={disabled || loading}
        {...props}
      >
        {ripples.map((r) => (
          <span
            key={r.id}
            aria-hidden="true"
            style={{ left: r.x, top: r.y, width: r.size, height: r.size }}
            className="touch-ripple pointer-events-none absolute rounded-full bg-current/25"
          />
        ))}
        {loading && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />}
        {children}
      </button>
    );
  },
);
Button.displayName = "Button";

export const Card = ({
  className,
  interactive,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { interactive?: boolean }) => (
  <div className={cn("card", interactive && "card-interactive", className)} {...props} />
);

export const Badge = ({
  tone = "neutral",
  className,
  children,
}: {
  tone?: "neutral" | "teal" | "amber" | "red" | "blue" | "green";
  className?: string;
  children: React.ReactNode;
}) => {
  const tones = {
    neutral: "bg-ink/5 text-ink-soft",
    teal: "bg-teal/10 text-teal",
    amber: "bg-amber-100 text-amber-800",
    red: "bg-red-100 text-red-700",
    blue: "bg-blue-100 text-blue-700",
    green: "bg-emerald-100 text-emerald-700",
  };
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold", tones[tone], className)}>
      {children}
    </span>
  );
};

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => <input ref={ref} className={cn("field", className)} {...props} />,
);
Input.displayName = "Input";

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => <textarea ref={ref} className={cn("field min-h-24 resize-y", className)} {...props} />,
);
Textarea.displayName = "Textarea";

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => (
    <select ref={ref} className={cn("field", className)} {...props}>
      {children}
    </select>
  ),
);
Select.displayName = "Select";

export const Label = ({ className, children, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) => (
  <label className={cn("label", className)} {...props}>
    {children}
  </label>
);

export function Tabs({
  tabs,
  active,
  onChange,
}: {
  tabs: Array<{ id: string; label: string; count?: number }>;
  active: string;
  onChange: (id: string) => void;
}) {
  const layoutId = React.useId();
  return (
    <div className="scroll-thin flex gap-1 overflow-x-auto border-b border-paper-line">
      {tabs.map((tab) => {
        const isActive = active === tab.id;
        return (
          <button
            key={tab.id}
            onClick={() => onChange(tab.id)}
            className={cn(
              "relative -mb-px whitespace-nowrap px-4 py-3 text-sm font-medium transition-colors duration-150",
              isActive ? "text-teal" : "text-ink-muted hover:text-ink",
            )}
          >
            {tab.label}
            {tab.count !== undefined && (
              <span className="ml-2 rounded-full bg-ink/5 px-1.5 py-0.5 text-[10px]">{tab.count}</span>
            )}
            {isActive && (
              <motion.span
                layoutId={`tab-underline-${layoutId}`}
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
                className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-teal"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

export function Table({
  headers,
  children,
  className,
}: {
  headers: string[];
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("scroll-thin overflow-x-auto", className)}>
      <table className="w-full min-w-[560px] text-left text-sm">
        <thead>
          <tr className="border-b border-paper-line text-[11px] uppercase tracking-wider text-ink-muted">
            {headers.map((h) => (
              <th key={h} className="px-3 py-2.5 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-paper-line/70 [&_tr]:transition-colors [&_tr]:duration-150 [&_tr:hover]:bg-ink/[0.025] dark:[&_tr:hover]:bg-white/[0.03]">
          {children}
        </tbody>
      </table>
    </div>
  );
}

export const Skeleton = ({ className }: { className?: string }) => (
  <div className={cn("skeleton-shimmer animate-shimmer rounded-lg", className)} />
);

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-paper-line px-6 py-12 text-center">
      <p className="font-medium text-ink">{title}</p>
      {hint && <p className="mt-1 max-w-sm text-sm text-ink-muted">{hint}</p>}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    if (open) window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: EASE_OUT }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-sm"
          onMouseDown={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.22, ease: EASE_OUT }}
            className={cn("card max-h-[88vh] w-full overflow-y-auto p-6 shadow-lift", wide ? "max-w-3xl" : "max-w-lg")}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-serif text-xl font-semibold">{title}</h3>
              <button
                onClick={onClose}
                className="rounded-lg p-1 text-ink-muted transition-colors hover:bg-ink/5 hover:text-ink"
                aria-label="Close"
              >
                ✕
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
