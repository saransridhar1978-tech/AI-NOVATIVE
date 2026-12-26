"use client";

import React, { useMemo, useState } from "react";
import { Activity, Search } from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";
import { cn, formatDateTime, formatRelativeTime } from "@/lib/utils";
import type { ActivityCategory } from "@/types/competition";

const CATEGORIES: Array<"all" | ActivityCategory> = [
  "all",
  "auth",
  "registration",
  "submission",
  "shortlist",
  "judging",
  "timer",
  "round",
  "results",
  "admin",
];

export default function ParticipantActivityPage() {
  const { state } = useDemoStore();
  const [category, setCategory] = useState<"all" | ActivityCategory>("all");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.activities.filter((act) => {
      if (category !== "all" && act.category !== category) return false;
      if (!q) return true;
      return (
        act.message.toLowerCase().includes(q) ||
        act.actor.toLowerCase().includes(q) ||
        (act.teamId?.toLowerCase().includes(q) ?? false) ||
        ((state.teams.find((t) => t.id === act.teamId)?.teamCode?.toLowerCase().includes(q)) ?? false)
      );
    });
  }, [state.activities, state.teams, category, query]);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-gold-300">
          Audit Timeline
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold tracking-[0.06em] gold-gradient-text">
          Participant Activity
        </h1>
        <p className="mt-1 text-sm text-purple-200/85">
          Chronological stream of sign-ins, uploads, shortlist decisions, timer updates, and jury
          actions.
        </p>
      </div>

      <div className="crystal-panel space-y-3 rounded-2xl p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gold-400/75" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter activity messages, actors, or Team IDs..."
            className="crystal-input h-11 pl-10 pr-4 text-sm"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={cn(
                "rounded-full border px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] transition-colors",
                category === cat
                  ? "border-gold-400/70 bg-gold-500/20 text-gold-200"
                  : "border-gold-500/18 bg-charcoal-950/50 text-purple-300 hover:border-gold-400/45"
              )}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="crystal-panel rounded-3xl p-5 sm:p-7">
        <div className="space-y-4">
          {filtered.map((act) => (
            <div
              key={act.id}
              className="flex flex-col gap-2 rounded-2xl border border-gold-500/14 bg-charcoal-950/42 p-4 sm:flex-row sm:items-start sm:justify-between"
            >
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-gold-500/35 bg-purple-900/50 text-gold-300">
                  <Activity className="h-3.5 w-3.5" />
                </div>
                <div>
                  <p className="text-sm text-purple-100">{act.message}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-[0.16em]">
                    <span className="rounded-full border border-gold-500/30 bg-gold-500/10 px-2 py-0.5 text-gold-300">
                      {act.category}
                    </span>
                    <span className="text-purple-300">{act.actor}</span>
                    {act.teamId && (
                      <span className="text-purple-300">
                        · {state.teams.find((t) => t.id === act.teamId)?.teamCode ?? act.teamId}
                      </span>
                    )}
                    {act.roundId && <span className="text-gold-300/80">· Round {act.roundId}</span>}
                  </div>
                </div>
              </div>
              <div className="shrink-0 pl-11 text-left sm:pl-0 sm:text-right">
                <p className="text-xs font-medium text-gold-200">
                  {formatRelativeTime(act.timestamp)}
                </p>
                <p className="text-[10px] text-purple-300">{formatDateTime(act.timestamp)}</p>
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <p className="py-10 text-center text-sm text-purple-300">
              No activity entries match your current filter.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
