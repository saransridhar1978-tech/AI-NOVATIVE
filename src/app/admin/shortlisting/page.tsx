"use client";

import React, { useState } from "react";
import { ArrowRight, RotateCcw, Sparkles, XCircle } from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { cn } from "@/lib/utils";
import type { RoundId } from "@/types/competition";

export default function ShortlistingPage() {
  const {
    state,
    shortlistTeamForNextRound,
    rejectTeamInRound,
    revertTeamRoundDecision,
  } = useDemoStore();
  const [activeTab, setActiveTab] = useState<RoundId>(1);

  const stageSubs = state.submissions.filter((s) => s.roundId === activeTab);
  const stageTeams = state.teams.filter(
    (t) =>
      stageSubs.some((s) => s.teamId === t.id) ||
      t.roundProgress[activeTab] === "submitted" ||
      t.roundProgress[activeTab] === "shortlisted" ||
      t.roundProgress[activeTab] === "rejected" ||
      t.roundProgress[activeTab] === "finalist"
  );

  const nextRoundLabel = activeTab < 3 ? `Round ${activeTab + 1}` : "Finalist Crown";

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-gold-300">
          Qualification Gate
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold tracking-[0.06em] gold-gradient-text">
          Shortlisting
        </h1>
        <p className="mt-1 text-sm text-purple-200/85">
          Shortlisting a team unlocks their next round card with the golden crystal unlocking
          animation inside the Participant Portal.
        </p>
      </div>

      {/* Round Transition Tabs */}
      <div className="flex flex-wrap gap-3">
        {([
          { id: 1 as RoundId, label: "Round 1 → Unlock Round 2" },
          { id: 2 as RoundId, label: "Round 2 → Unlock Round 3" },
          { id: 3 as RoundId, label: "Round 3 → Confirm Finalists" },
        ]).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "rounded-2xl border px-5 py-3 text-xs font-semibold uppercase tracking-[0.16em] transition-all",
              activeTab === tab.id
                ? "crystal-panel-strong border-gold-400/75 text-gold-200 shadow-[0_0_24px_-8px_rgba(243,191,76,0.5)]"
                : "crystal-panel border-gold-500/20 text-purple-300 hover:border-gold-400/45 hover:text-purple-100"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Queue List */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {stageTeams.map((team) => {
          const sub = stageSubs.find((s) => s.teamId === team.id);
          const score = sub ? state.scores[sub.id]?.total ?? null : null;
          const status = team.roundProgress[activeTab];
          const isShortlisted =
            status === "shortlisted" || status === "finalist" || status === "winner";
          const isRejected = status === "rejected";

          return (
            <div
              key={team.id}
              className="crystal-panel flex flex-col gap-4 overflow-hidden rounded-3xl p-5 sm:flex-row"
            >
              <div className="relative h-36 w-full shrink-0 overflow-hidden rounded-2xl border border-gold-500/25 bg-charcoal-950 sm:h-auto sm:w-44">
                {sub && sub.imageUrl ? (
                  <img
                    src={sub.imageUrl}
                    alt={sub.title}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center p-4 text-center text-[11px] text-purple-300">
                    {sub ? "Preview unavailable" : "No upload recorded"}
                  </div>
                )}
                {score !== null && (
                  <div className="absolute bottom-2 right-2 rounded-full border border-gold-400/60 bg-charcoal-950/85 px-2.5 py-0.5 text-[11px] font-semibold text-gold-200">
                    {score}/100
                  </div>
                )}
              </div>

              <div className="flex flex-1 flex-col justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-lg font-semibold text-gold-200">
                        {team.name}
                      </h2>
                      <p className="text-[11px] text-purple-300">
                        {team.teamCode ?? team.id} · {team.college}
                      </p>
                    </div>
                    <StatusBadge
                      variant={
                        isShortlisted ? "shortlisted" : isRejected ? "rejected" : "pending"
                      }
                      label={isShortlisted ? "Shortlisted" : isRejected ? "Rejected" : "Pending"}
                    />
                  </div>
                  {sub && (
                    <p className="mt-2.5 text-xs text-purple-100">
                      Entry: <span className="font-serif italic text-gold-200">“{sub.title}”</span>
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  {!isShortlisted && (
                    <button
                      type="button"
                      onClick={() => shortlistTeamForNextRound(team.id, activeTab)}
                      className="crystal-btn-gold h-9 flex-1 px-4 text-[11px] uppercase tracking-[0.14em]"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Shortlist</span>
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  )}
                  {!isRejected && (
                    <button
                      type="button"
                      onClick={() => rejectTeamInRound(team.id, activeTab)}
                      className="crystal-btn-glass h-9 border-dashed px-3.5 text-[11px] uppercase tracking-[0.12em]"
                    >
                      <XCircle className="h-3.5 w-3.5 text-gold-300" />
                      <span>Reject</span>
                    </button>
                  )}
                  {(isShortlisted || isRejected) && (
                    <button
                      type="button"
                      onClick={() => revertTeamRoundDecision(team.id, activeTab)}
                      className="crystal-btn-glass h-9 px-3.5 text-[11px] uppercase tracking-[0.12em]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Reset</span>
                    </button>
                  )}
                </div>
                {isShortlisted && (
                  <p className="text-[10px] uppercase tracking-[0.16em] text-gold-300/90">
                    Unlocked: {nextRoundLabel}
                  </p>
                )}
              </div>
            </div>
          );
        })}

        {stageTeams.length === 0 && (
          <div className="crystal-panel col-span-full rounded-3xl p-12 text-center text-sm text-purple-300">
            No teams have entered the review queue for Round {activeTab} yet.
          </div>
        )}
      </div>
    </div>
  );
}
