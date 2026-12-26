"use client";

import React, { useEffect, useState } from "react";
import { Pause, Play, Radio, RotateCcw, Square, Timer } from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { cn, formatHMS } from "@/lib/utils";
import type { RoundId } from "@/types/competition";

export default function TimerManagementPage() {
  const {
    state,
    hydrated,
    getRemainingSeconds,
    setTimerDuration,
    setTimerStatus,
    resetTimer,
    setActiveBroadcastRound,
  } = useDemoStore();

  const [draftMinutes, setDraftMinutes] = useState<Record<RoundId, string>>({
    1: "60",
    2: "30",
    3: "30",
  });

  useEffect(() => {
    setDraftMinutes({
      1: String(Math.max(1, Math.round(state.timers[1].durationSeconds / 60))),
      2: String(Math.max(1, Math.round(state.timers[2].durationSeconds / 60))),
      3: String(Math.max(1, Math.round(state.timers[3].durationSeconds / 60))),
    });
  }, [state.timers]);

  if (!hydrated) return null;

  return (
    <div className="mx-auto max-w-7xl space-y-7">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-gold-300">
          Synchronization Studio
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold tracking-[0.06em] gold-gradient-text">
          Timer Management
        </h1>
        <p className="mt-1 text-sm text-purple-200/85">
          Starting, pausing, or resetting a timer here instantly updates the Participant Dashboard
          countdown across all connected screens in real time.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {([1, 2, 3] as RoundId[]).map((roundId) => {
          const timer = state.timers[roundId];
          const remaining = getRemainingSeconds(roundId);
          const { formatted } = formatHMS(remaining);
          const pct =
            timer.durationSeconds > 0
              ? Math.max(0, Math.min(100, (remaining / timer.durationSeconds) * 100))
              : 0;
          const isBroadcast = state.settings.activeBroadcastRound === roundId;

          return (
            <section
              key={roundId}
              className={cn(
                "crystal-panel-strong crystal-refract flex flex-col rounded-[2rem] p-6 transition-all",
                isBroadcast && "border-gold-400/65 shadow-[0_0_40px_-14px_rgba(243,191,76,0.45)]"
              )}
            >
              <div className="relative z-10 flex items-start justify-between gap-3">
                <div>
                  <span className="font-display text-[11px] font-semibold uppercase tracking-[0.24em] text-gold-300">
                    Round {roundId} Timer
                  </span>
                  <h2 className="mt-1 font-serif text-xl font-semibold text-purple-100">
                    {state.rounds[roundId].subtitle}
                  </h2>
                </div>
                <StatusBadge variant={timer.status} />
              </div>

              {/* Digital Display */}
              <div className="relative z-10 my-6 rounded-2xl border border-gold-500/28 bg-charcoal-950/70 px-4 py-7 text-center shadow-inner">
                <p className="font-display text-4xl font-semibold tracking-wider tabular-nums-gold gold-static-text sm:text-5xl">
                  {formatted}
                </p>
                <div className="mx-auto mt-4 h-1.5 w-4/5 overflow-hidden rounded-full bg-purple-900/50">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-purple-400 via-gold-500 to-gold-200 transition-all duration-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p className="mt-2.5 text-[10px] uppercase tracking-[0.22em] text-purple-300">
                  Set Duration: {Math.round(timer.durationSeconds / 60)} min
                </p>
              </div>

              {/* Duration Setter */}
              <div className="relative z-10 mb-5 flex items-end gap-2.5">
                <div className="flex-1">
                  <label className="mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.2em] text-gold-300">
                    Set Duration (Minutes)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={720}
                    value={draftMinutes[roundId]}
                    onChange={(e) =>
                      setDraftMinutes((prev) => ({ ...prev, [roundId]: e.target.value }))
                    }
                    className="crystal-input h-10 px-3.5 text-sm tabular-nums-gold"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const mins = Number(draftMinutes[roundId]);
                    if (!Number.isNaN(mins) && mins > 0) {
                      setTimerDuration(roundId, mins * 60);
                    }
                  }}
                  className="crystal-btn-glass h-10 px-4 text-xs uppercase tracking-[0.14em]"
                >
                  <Timer className="h-3.5 w-3.5 text-gold-300" />
                  <span>Set</span>
                </button>
              </div>

              {/* Controls Grid */}
              <div className="relative z-10 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setTimerStatus(roundId, "running")}
                  disabled={timer.status === "running"}
                  className="crystal-btn-gold h-10 text-[11px] uppercase tracking-[0.14em]"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>{timer.status === "paused" ? "Resume" : "Start"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTimerStatus(roundId, "paused")}
                  disabled={timer.status !== "running"}
                  className="crystal-btn-glass h-10 text-[11px] uppercase tracking-[0.14em]"
                >
                  <Pause className="h-3.5 w-3.5" />
                  <span>Pause</span>
                </button>
                <button
                  type="button"
                  onClick={() => resetTimer(roundId)}
                  className="crystal-btn-glass h-10 text-[11px] uppercase tracking-[0.14em]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTimerStatus(roundId, "completed")}
                  className="crystal-btn-glass h-10 border-dashed text-[11px] uppercase tracking-[0.14em]"
                >
                  <Square className="h-3 w-3" />
                  <span>Stop</span>
                </button>
              </div>

              {/* Broadcast to Dashboard Toggle */}
              <button
                type="button"
                onClick={() => setActiveBroadcastRound(roundId)}
                className={cn(
                  "relative z-10 mt-4 flex h-10 w-full items-center justify-center gap-2 rounded-xl border text-[11px] font-semibold uppercase tracking-[0.16em] transition-all",
                  isBroadcast
                    ? "border-gold-400/70 bg-gold-500/18 text-gold-200"
                    : "border-gold-500/20 bg-charcoal-950/45 text-purple-300 hover:border-gold-400/45 hover:text-gold-200"
                )}
              >
                <Radio className="h-3.5 w-3.5" />
                <span>{isBroadcast ? "Live on Participant View" : "Display on Dashboard"}</span>
              </button>
            </section>
          );
        })}
      </div>
    </div>
  );
}
