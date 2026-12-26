"use client";

import React from "react";
import {
  CheckCircle2,
  Clock,
  Crown,
  Lock,
  Pause,
  Play,
  ShieldAlert,
  Sparkles,
  XCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type BadgeVariant =
  | "available"
  | "open"
  | "running"
  | "shortlisted"
  | "approved"
  | "winner"
  | "finalist"
  | "active"
  | "online"
  | "submitted"
  | "pending"
  | "waiting"
  | "paused"
  | "completed"
  | "locked"
  | "closed"
  | "disabled"
  | "offline"
  | "rejected";

const VARIANT_MAP: Record<
  BadgeVariant,
  { classes: string; icon: React.ComponentType<{ className?: string }>; label?: string }
> = {
  available: {
    classes: "border-gold-500/60 bg-gold-500/15 text-gold-300 shadow-[0_0_16px_-6px_rgba(243,191,76,0.55)]",
    icon: Sparkles,
  },
  open: {
    classes: "border-gold-500/60 bg-gold-500/15 text-gold-300",
    icon: Play,
  },
  running: {
    classes: "border-gold-400/75 bg-gold-500/20 text-gold-200 shadow-[0_0_18px_-5px_rgba(243,191,76,0.65)]",
    icon: Play,
  },
  shortlisted: {
    classes: "border-gold-500/70 bg-gold-500/20 text-gold-200",
    icon: Sparkles,
  },
  approved: {
    classes: "border-gold-500/55 bg-gold-500/14 text-gold-300",
    icon: CheckCircle2,
  },
  winner: {
    classes: "border-gold-300 bg-gradient-to-r from-gold-600/35 to-gold-400/35 text-gold-100 shadow-[0_0_20px_-4px_rgba(243,191,76,0.75)]",
    icon: Crown,
  },
  finalist: {
    classes: "border-gold-400/65 bg-purple-700/45 text-gold-200",
    icon: Crown,
  },
  active: {
    classes: "border-gold-500/45 bg-gold-500/12 text-gold-300",
    icon: CheckCircle2,
  },
  online: {
    classes: "border-gold-500/50 bg-gold-500/14 text-gold-300",
    icon: Sparkles,
  },
  submitted: {
    classes: "border-purple-300/55 bg-purple-600/30 text-purple-100",
    icon: CheckCircle2,
  },
  pending: {
    classes: "border-purple-300/45 bg-purple-700/30 text-purple-200",
    icon: Clock,
  },
  waiting: {
    classes: "border-purple-300/40 bg-purple-800/35 text-purple-200",
    icon: Clock,
  },
  paused: {
    classes: "border-gold-600/45 bg-purple-800/45 text-gold-200/90",
    icon: Pause,
  },
  completed: {
    classes: "border-gold-500/60 bg-gradient-to-r from-purple-700/40 to-gold-500/18 text-gold-200",
    icon: CheckCircle2,
  },
  locked: {
    classes: "border-purple-400/28 bg-charcoal-900/75 text-purple-300/90",
    icon: Lock,
  },
  closed: {
    classes: "border-purple-400/35 bg-charcoal-900/75 text-purple-300",
    icon: Lock,
  },
  disabled: {
    classes: "border-dashed border-gold-700/45 bg-charcoal-900/70 text-purple-300/80",
    icon: ShieldAlert,
  },
  offline: {
    classes: "border-purple-500/25 bg-charcoal-900/60 text-purple-300/80",
    icon: Clock,
  },
  rejected: {
    classes: "border-dashed border-gold-600/55 bg-purple-900/55 text-gold-300/85",
    icon: XCircle,
  },
};

interface StatusBadgeProps {
  variant: BadgeVariant;
  label?: string;
  className?: string;
  showIcon?: boolean;
}

export function StatusBadge({ variant, label, className, showIcon = true }: StatusBadgeProps) {
  const cfg = VARIANT_MAP[variant] ?? VARIANT_MAP.pending;
  const Icon = cfg.icon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] backdrop-blur-md whitespace-nowrap",
        cfg.classes,
        className
      )}
    >
      {showIcon && <Icon className="h-3 w-3 shrink-0" />}
      <span>{label ?? variant}</span>
    </span>
  );
}
