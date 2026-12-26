"use client";

import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Crown, Download, Eye, EyeOff, Sparkles, Trophy } from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";
import { ConfirmCrystalModal } from "@/components/ui/CrystalModal";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { cn, computeLeaderboard, downloadTextFile, exportLeaderboardToCsv } from "@/lib/utils";

export default function ResultsAndLeaderboardPage() {
  const { state, updateSettings, declareWinner, pushToast } = useDemoStore();
  const [confirmWinnerId, setConfirmWinnerId] = useState<string | null>(null);

  const rows = useMemo(
    () => computeLeaderboard(state.teams, state.scores, state.settings.winnerTeamId),
    [state.teams, state.scores, state.settings.winnerTeamId]
  );

  const top3 = rows.slice(0, 3);
  // Display podium order: 2nd | 1st | 3rd
  const podiumOrder = [top3[1], top3[0], top3[2]].filter(Boolean);

  const handleExport = () => {
    const csv = exportLeaderboardToCsv(rows);
    downloadTextFile("ai-novative-meme-maker-results.csv", csv, "text/csv;charset=utf-8;");
    pushToast({
      title: "Results exported",
      description: "Downloaded ai-novative-meme-maker-results.csv.",
      tone: "gold",
    });
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-gold-300">
            Championship Standings
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-[0.06em] gold-gradient-text">
            Results and Leaderboard
          </h1>
          <p className="mt-1 text-sm text-purple-200/85">
            Live composite totals computed across Rounds 1, 2, and 3.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() =>
              updateSettings({ resultsPublished: !state.settings.resultsPublished })
            }
            className={
              state.settings.resultsPublished
                ? "crystal-btn-glass h-10 px-4 text-xs uppercase tracking-[0.16em]"
                : "crystal-btn-gold h-10 px-4 text-xs uppercase tracking-[0.16em]"
            }
          >
            {state.settings.resultsPublished ? (
              <>
                <EyeOff className="h-3.5 w-3.5" />
                <span>Hide Results</span>
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5" />
                <span>Publish Results</span>
              </>
            )}
          </button>

          {rows[0] && (
            <button
              type="button"
              onClick={() => setConfirmWinnerId(rows[0].team.id)}
              className="crystal-btn-gold h-10 px-4 text-xs uppercase tracking-[0.16em]"
            >
              <Crown className="h-3.5 w-3.5" />
              <span>Declare Winner</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleExport}
            className="crystal-btn-glass h-10 px-4 text-xs uppercase tracking-[0.16em]"
          >
            <Download className="h-3.5 w-3.5 text-gold-300" />
            <span>Export Results</span>
          </button>
        </div>
      </div>

      {/* Publication Status Strip */}
      <div className="crystal-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-3.5 text-xs">
        <div className="flex items-center gap-3">
          <StatusBadge
            variant={state.settings.resultsPublished ? "available" : "waiting"}
            label={state.settings.resultsPublished ? "Published Live" : "Hidden (Internal Review)"}
          />
          {state.settings.winnerTeamId && (
            <StatusBadge
              variant="winner"
              label={`Champion: ${
                state.teams.find((t) => t.id === state.settings.winnerTeamId)?.name ??
                state.settings.winnerTeamId
              }`}
            />
          )}
        </div>
        <span className="text-purple-300">
          {state.settings.resultsPublished
            ? "Visible on Participant Dashboard."
            : "Only visible inside Curator Admin Portal."}
        </span>
      </div>

      {/* 3D Crystal Podium for Top 3 */}
      {podiumOrder.length > 0 && (
        <section className="perspective-1200 relative overflow-hidden rounded-[2rem] border border-gold-500/30 bg-gradient-to-b from-purple-900/45 via-charcoal-900/85 to-charcoal-950/92 px-5 pb-0 pt-10 sm:px-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-0 h-72 w-[520px] -translate-x-1/2 rounded-full blur-[95px]"
            style={{
              background:
                "radial-gradient(circle, rgba(243,191,76,0.28) 0%, rgba(107,88,124,0.24) 52%, transparent 78%)",
            }}
          />

          <div className="relative z-10 grid grid-cols-1 items-end gap-5 sm:grid-cols-3">
            {podiumOrder.map((row) => {
              const isFirst = row.rank === 1;
              const isSecond = row.rank === 2;
              const heightClass = isFirst ? "sm:h-52" : isSecond ? "sm:h-40" : "sm:h-32";

              return (
                <motion.div
                  key={row.team.id}
                  initial={{ opacity: 0, y: 28 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: row.rank * 0.08, duration: 0.55 }}
                  className={cn("flex flex-col items-center text-center", isFirst && "sm:order-2", isSecond && "sm:order-1", row.rank === 3 && "sm:order-3")}
                >
                  {/* Trophy Crest */}
                  <div
                    className={cn(
                      "mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border shadow-2xl",
                      isFirst
                        ? "h-16 w-16 border-gold-300 bg-gradient-to-br from-gold-400/40 to-purple-700/55 text-gold-100 shadow-[0_0_40px_rgba(243,191,76,0.55)]"
                        : "border-gold-500/40 bg-purple-900/55 text-gold-300"
                    )}
                  >
                    {isFirst ? <Crown className="h-8 w-8" /> : <Trophy className="h-6 w-6" />}
                  </div>

                  <p className="font-display text-lg font-semibold text-gold-200">
                    {row.team.name}
                  </p>
                  <p className="text-[11px] text-purple-300">{row.team.teamCode ?? row.team.id}</p>
                  <p className="mt-1 mb-4 font-display text-2xl font-semibold tabular-nums-gold gold-static-text">
                    {row.totalScore} pts
                  </p>

                  {/* Crystal Podium Block */}
                  <div
                    className={cn(
                      "crystal-refract flex w-full flex-col items-center justify-center rounded-t-3xl border border-b-0 px-4 py-6",
                      heightClass,
                      isFirst
                        ? "border-gold-300/75 bg-gradient-to-b from-gold-500/30 via-purple-700/45 to-charcoal-950/90"
                        : "border-gold-500/30 bg-gradient-to-b from-purple-700/38 via-charcoal-800/70 to-charcoal-950/90"
                    )}
                  >
                    <span className="font-display text-5xl font-semibold gold-static-text">
                      {row.rank}
                    </span>
                    <span className="mt-1 text-[10px] font-semibold uppercase tracking-[0.26em] text-purple-200">
                      {isFirst ? "Champion Tier" : isSecond ? "Silver Laurel" : "Bronze Facet"}
                    </span>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </section>
      )}

      {/* Full Leaderboard Table */}
      <div className="crystal-panel overflow-hidden rounded-3xl">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead>
              <tr className="border-b border-gold-500/20 bg-purple-900/30 text-[10px] font-semibold uppercase tracking-[0.2em] text-gold-300">
                <th className="px-5 py-4">Rank</th>
                <th className="px-4 py-4">Team Name</th>
                <th className="px-4 py-4">Team ID</th>
                <th className="px-4 py-4 text-center">Round 1</th>
                <th className="px-4 py-4 text-center">Round 2</th>
                <th className="px-4 py-4 text-center">Round 3</th>
                <th className="px-4 py-4 text-center">Total Score</th>
                <th className="px-4 py-4">Final Status</th>
                <th className="px-5 py-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.team.id}
                  className={cn(
                    "border-b border-gold-500/10 transition-colors last:border-0 hover:bg-purple-800/25",
                    row.rank === 1 && "bg-gold-500/10",
                    row.finalStatus === "Winner" && "bg-gold-500/16"
                  )}
                >
                  <td className="px-5 py-4 font-display text-lg font-semibold text-gold-300">
                    {row.rank === 1 ? (
                      <span className="inline-flex items-center gap-1.5">
                        <Crown className="h-4 w-4" />1
                      </span>
                    ) : (
                      `#${row.rank}`
                    )}
                  </td>
                  <td className="px-4 py-4">
                    <p className="font-semibold text-purple-100">{row.team.name}</p>
                    <p className="text-[11px] text-purple-300">{row.team.college}</p>
                  </td>
                  <td className="px-4 py-4 text-xs tracking-wider text-purple-200">
                    {row.team.teamCode ?? row.team.id}
                  </td>
                  <td className="px-4 py-4 text-center tabular-nums-gold text-purple-200">
                    {row.round1Score ?? "—"}
                  </td>
                  <td className="px-4 py-4 text-center tabular-nums-gold text-purple-200">
                    {row.round2Score ?? "—"}
                  </td>
                  <td className="px-4 py-4 text-center tabular-nums-gold text-purple-200">
                    {row.round3Score ?? "—"}
                  </td>
                  <td className="px-4 py-4 text-center font-display text-lg font-semibold tabular-nums-gold gold-static-text">
                    {row.totalScore}
                  </td>
                  <td className="px-4 py-4">
                    <StatusBadge
                      variant={
                        row.finalStatus === "Winner"
                          ? "winner"
                          : row.finalStatus === "Finalist"
                          ? "finalist"
                          : row.finalStatus === "Shortlisted"
                          ? "shortlisted"
                          : row.finalStatus === "Disabled"
                          ? "disabled"
                          : row.finalStatus === "Completed"
                          ? "completed"
                          : "active"
                      }
                      label={row.finalStatus}
                    />
                  </td>
                  <td className="px-5 py-4 text-right">
                    <button
                      type="button"
                      onClick={() => setConfirmWinnerId(row.team.id)}
                      className="crystal-btn-glass h-8 rounded-lg px-3 text-[11px] text-gold-200"
                    >
                      <Sparkles className="h-3 w-3" />
                      <span>Crown</span>
                    </button>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-6 py-12 text-center text-sm text-purple-300">
                    No teams registered or scored yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmCrystalModal
        open={Boolean(confirmWinnerId)}
        onClose={() => setConfirmWinnerId(null)}
        onConfirm={() => {
          if (confirmWinnerId) {
            declareWinner(confirmWinnerId);
            updateSettings({ resultsPublished: true });
          }
        }}
        title="Declare Grand Champion?"
        description={`This will crown ${
          state.teams.find((t) => t.id === confirmWinnerId)?.name ?? confirmWinnerId
        } as the official competition Winner and publish the leaderboard on the Participant Dashboard.`}
        confirmLabel="Declare Champion"
      />
    </div>
  );
}
