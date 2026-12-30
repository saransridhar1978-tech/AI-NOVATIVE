"use client";

import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Clock, Pause, Play, Sparkles } from "lucide-react";
import { cn, formatHMS } from "@/lib/utils";
import type { RoundId, TimerStatus } from "@/types/competition";
import { StatusBadge } from "./StatusBadge";

interface CountdownTimerProps {
  roundId: RoundId;
  roundTitle: string;
  remainingSeconds: number;
  durationSeconds: number;
  status: TimerStatus;
  compact?: boolean;
  className?: string;
}

function FlipDigit({ digit, status }: { digit: string; status: TimerStatus }) {
  return (
    <div className="relative flex h-[4.4rem] w-[2.75rem] items-center justify-center overflow-hidden rounded-2xl border border-gold-500/32 bg-gradient-to-b from-purple-800/55 via-charcoal-900/90 to-purple-900/65 shadow-[inset_0_1px_0_rgba(254,246,228,0.22),0_14px_30px_-14px_rgba(22,20,25,0.95)] sm:h-[6.2rem] sm:w-[4.1rem] lg:h-[7.5rem] lg:w-[5rem]">
      {/* Subtle horizontal crystal split crease */}
      <div className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-charcoal-950/65" />
      <div className="pointer-events-none absolute inset-x-0 top-[calc(50%+1px)] h-px bg-gold-500/12" />
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={digit}
          initial={{ y: -22, opacity: 0, filter: "blur(3px)" }}
          animate={{ y: 0, opacity: 1, filter: "blur(0px)" }}
          exit={{ y: 22, opacity: 0, filter: "blur(3px)" }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className={cn(
            "font-display text-4xl font-semibold tabular-nums-gold sm:text-6xl lg:text-7xl",
            status === "paused" || status === "waiting"
              ? "text-gold-300/80"
              : "gold-static-text drop-shadow-[0_0_22px_rgba(243,191,76,0.45)]"
          )}
        >
          {digit}
        </motion.span>
      </AnimatePresence>
    </div>
  );
}

export function CountdownTimer({
  roundId,
  roundTitle,
  remainingSeconds,
  durationSeconds,
  status,
  compact = false,
  className,
}: CountdownTimerProps) {
  const { hours, minutes, seconds, formatted } = formatHMS(remainingSeconds);
  const progress =
    durationSeconds > 0 ? Math.max(0, Math.min(100, (remainingSeconds / durationSeconds) * 100)) : 0;

  if (compact) {
    return (
      <div
        className={cn(
          "crystal-panel inline-flex items-center gap-3 rounded-2xl px-4 py-2.5",
          className
        )}
      >
        <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-gold-500/40 bg-gold-500/15 text-gold-300">
          {status === "running" ? (
            <Play className="h-3.5 w-3.5" />
          ) : status === "paused" ? (
            <Pause className="h-3.5 w-3.5" />
          ) : (
            <Clock className="h-3.5 w-3.5" />
          )}
        </div>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-purple-300">
            Round {roundId} Timer · {status}
          </p>
          <p className="font-display text-lg font-semibold tracking-wider tabular-nums-gold gold-static-text">
            {formatted}
          </p>
        </div>
      </div>
    );
  }

  const statusCopy: Record<TimerStatus, string> = {
    waiting: "Awaiting Admin Start Signal",
    running: "Official Synchronized Countdown",
    paused: "Countdown Temporarily Paused",
    completed: "ROUND ENDED – SUBMISSIONS CLOSED",
  };

  return (
    <div className={cn("relative mx-auto w-full max-w-4xl perspective-1200", className)}>
      {/* Ambient purple & gold halo behind container */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute -inset-4 rounded-[2.5rem] blur-3xl transition-opacity duration-700",
          status === "running" ? "opacity-80" : status === "completed" ? "opacity-90" : "opacity-45"
        )}
        style={{
          background:
            "radial-gradient(circle at 50% 50%, rgba(243,191,76,0.2) 0%, rgba(107,88,124,0.38) 46%, transparent 74%)",
        }}
      />

      {/* Animated rotating gold orbital border */}
      <div
        className={cn(
          "timer-orbital-border shadow-[0_32px_80px_-24px_rgba(22,20,25,0.95)]",
          status === "paused" && "paused",
          status === "completed" && "completed",
          status === "waiting" && "paused"
        )}
      >
        <div className="crystal-refract relative rounded-[calc(1.75rem-1.5px)] bg-gradient-to-br from-purple-900/72 via-charcoal-800/92 to-charcoal-900/96 px-5 py-8 backdrop-blur-2xl sm:px-10 sm:py-10">
          {/* Decorative floating corner crystal sparkles */}
          <Sparkles
            aria-hidden="true"
            className="crystal-float-slow pointer-events-none absolute left-6 top-6 h-4 w-4 text-gold-400/55"
          />
          <Sparkles
            aria-hidden="true"
            className="crystal-float-alt pointer-events-none absolute right-7 top-7 h-3.5 w-3.5 text-gold-300/45"
          />

          <div className="relative z-10 flex flex-col items-center text-center">
            <div className="mb-3 flex flex-wrap items-center justify-center gap-3">
              <span className="text-[11px] font-semibold uppercase tracking-[0.28em] text-purple-200">
                {roundTitle}
              </span>
              <StatusBadge variant={status} label={status} />
            </div>

            <p className="mb-6 text-xs tracking-[0.16em] uppercase text-gold-300/80">
              {statusCopy[status]}
            </p>

            {/* Monumental HH : MM : SS digits */}
            <div className="flex items-center justify-center gap-2 sm:gap-4" aria-label={`Timer ${formatted}`}>
              <div className="flex flex-col items-center gap-2">
                <div className="flex gap-1.5 sm:gap-2.5">
                  <FlipDigit digit={hours[0]} status={status} />
                  <FlipDigit digit={hours[1]} status={status} />
                </div>
                <span className="text-[10px] font-semibold uppercase tracking-[0.28em] text-purple-300">
                  Hours
                </span>
              </div>

              <span className="mb-6 font-display text-3xl text-gold-400/90 sm:text-5xl lg:text-6xl">
                :
              </span>

              <div className="flex flex-col items-center gap-2">
                <div className="flex gap-1.5 sm:gap-2.5">
                  <FlipDigit digit={minutes[0]} status={status} />
                  <FlipDigit digit={minutes[1]} status={status} />
                </div>
                <span className="text-[10px] font-semibold uppercase tracking-[0.28em] text-purple-300">
                  Minutes
                </span>
              </div>

              <span className="mb-6 font-display text-3xl text-gold-400/90 sm:text-5xl lg:text-6xl">
                :
              </span>

              <div className="flex flex-col items-center gap-2">
                <div className="flex gap-1.5 sm:gap-2.5">
                  <FlipDigit digit={seconds[0]} status={status} />
                  <FlipDigit digit={seconds[1]} status={status} />
                </div>
                <span className="text-[10px] font-semibold uppercase tracking-[0.28em] text-purple-300">
                  Seconds
                </span>
              </div>
            </div>

            {/* Crystal refraction progress bar */}
            <div className="mt-8 w-full max-w-xl">
              <div className="h-1.5 w-full overflow-hidden rounded-full border border-gold-500/20 bg-charcoal-950/70">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-purple-400 via-gold-500 to-gold-200 shadow-[0_0_16px_rgba(243,191,76,0.65)]"
                  animate={{ width: `${progress}%` }}
                  transition={{ duration: 0.6, ease: "easeOut" }}
                />
              </div>
              <div className="mt-2.5 flex items-center justify-between text-[11px] uppercase tracking-[0.2em] text-purple-300/85">
                <span>Server Synchronized</span>
                <span className="text-gold-300/90">{Math.round(progress)}% Remaining</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
