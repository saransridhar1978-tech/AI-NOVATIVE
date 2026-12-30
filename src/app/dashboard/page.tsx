"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { AnimatePresence, motion } from "framer-motion";
import {
  Building2,
  Crown,
  LogOut,
  Shield,
  Sparkles,
  Trophy,
  User,
  Users,
} from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";
import { BrandMark } from "@/components/ui/BrandMark";
import { CountdownTimer } from "@/components/ui/CountdownTimer";
import { RoundCrystalCard } from "@/components/dashboard/RoundCrystalCard";
import { CrystalModal } from "@/components/ui/CrystalModal";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { cn, computeLeaderboard, formatDateTime, getEffectiveRoundState } from "@/lib/utils";
import type { ParticipantRoundState, RoundId } from "@/types/competition";

const CrystalBackdrop = dynamic(
  () => import("@/components/three/CrystalBackdrop").then((m) => m.CrystalBackdrop),
  { ssr: false }
);

export default function ParticipantDashboardPage() {
  const router = useRouter();
  const {
    state,
    hydrated,
    currentTeam,
    getRemainingSeconds,
    getServerNowMs,
    logoutAsync,
    markUnlockSeen,
    setActiveBroadcastRound,
    pushToast,
  } = useDemoStore();

  const [profileOpen, setProfileOpen] = useState(false);

  // Redirect unauthenticated guests to Participant Login cleanly
  useEffect(() => {
    if (hydrated && !currentTeam && state.session.role === "guest") {
      router.replace("/");
    }
  }, [hydrated, currentTeam, state.session.role, router]);

  const activeRoundId = state.settings.activeBroadcastRound;
  const activeTimer = state.timers[activeRoundId];
  const remaining = getRemainingSeconds(activeRoundId);
  const serverNowMs = getServerNowMs();
  const activeRoundEffective = getEffectiveRoundState(
    state.rounds[activeRoundId],
    activeTimer,
    serverNowMs
  );

  const teamSubmissions = useMemo(
    () => (currentTeam ? state.submissions.filter((s) => s.teamId === currentTeam.id) : []),
    [state.submissions, currentTeam]
  );

  const leaderboard = useMemo(
    () => computeLeaderboard(state.teams, state.scores, state.settings.winnerTeamId),
    [state.teams, state.scores, state.settings.winnerTeamId]
  );

  if (!hydrated || (!currentTeam && state.session.role === "guest")) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="crystal-panel rounded-2xl px-8 py-6 text-center">
          <Sparkles className="mx-auto mb-2 h-6 w-6 animate-pulse text-gold-400" />
          <p className="font-display text-xs uppercase tracking-[0.26em] text-gold-200">
            Loading Competition Portal...
          </p>
        </div>
      </div>
    );
  }

  if (!currentTeam && state.session.role === "admin") {
    return (
      <div className="relative flex min-h-screen items-center justify-center px-4">
        <CrystalBackdrop
          enabled={state.settings.particlesEnabled}
          reducedMotion={state.settings.reducedMotion}
          variant="dashboard"
        />
        <div className="crystal-panel-strong relative z-10 max-w-md rounded-3xl p-8 text-center">
          <Shield className="mx-auto mb-4 h-10 w-10 text-gold-300" />
          <h1 className="font-display text-xl font-semibold text-gold-200">
            Administrator Session Active
          </h1>
          <p className="mt-2 text-sm text-purple-200">
            You are currently signed in to the Curator Admin Portal. Participant dashboards display
            individual team workspaces when signed in with a team account.
          </p>
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <Link
              href="/admin"
              className="crystal-btn-gold h-11 px-6 text-xs uppercase tracking-[0.18em]"
            >
              Return to Admin Portal
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const activeTeam = currentTeam!;
  const teamCodeDisplay = activeTeam.teamCode ?? activeTeam.id;

  const getTeamScoreForRound = (roundId: RoundId): number | null => {
    const sub = teamSubmissions.find((s) => s.roundId === roundId);
    if (!sub) return null;
    const sc = state.scores[sub.id];
    return sc ? sc.total : null;
  };

  const getRoundVisualState = (roundId: RoundId): ParticipantRoundState => {
    const eff = getEffectiveRoundState(state.rounds[roundId], state.timers[roundId], serverNowMs);
    const hasSub = teamSubmissions.some((s) => s.roundId === roundId);
    if (eff.phase === "open") return hasSub ? "submitted" : "available";
    if (eff.phase === "closed") return "completed";
    return hasSub ? "submitted" : "available";
  };

  const handleLogout = () => {
    void logoutAsync().then(() => router.push("/"));
  };

  const handleOpenRound = (roundId: RoundId) => {
    router.push(`/rounds/${roundId}`);
  };

  const handleUnlockComplete = (roundId: 2 | 3) => {
    markUnlockSeen(activeTeam.id, roundId);
    pushToast({
      title: `Round ${roundId} Unlocked`,
      description: `Congratulations, ${activeTeam.name}! Enter ${state.rounds[roundId].title}.`,
      tone: "gold",
    });
  };

  return (
    <div className="relative min-h-screen overflow-x-clip pb-20">
      <CrystalBackdrop
        enabled={state.settings.particlesEnabled}
        reducedMotion={state.settings.reducedMotion}
        variant="dashboard"
      />

      {/* Crystal-Glass Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-gold-500/18 bg-charcoal-900/72 backdrop-blur-2xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <Link href="/dashboard" className="shrink-0">
            <BrandMark size="sm" />
          </Link>

          {/* Team Metadata Pill Strip */}
          <div className="hidden items-center gap-5 rounded-full border border-gold-500/20 bg-purple-900/30 px-5 py-2 text-xs lg:flex">
            <div className="flex items-center gap-2">
              <span className="text-[10px] uppercase tracking-[0.2em] text-purple-300">Team</span>
              <span className="font-semibold text-gold-200">{activeTeam.name}</span>
              <span className="rounded-md border border-gold-500/35 bg-charcoal-950/70 px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-gold-300">
                {teamCodeDisplay}
              </span>
            </div>
            <span className="h-3.5 w-px bg-gold-500/25" />
            <div className="flex items-center gap-1.5 text-purple-200">
              <User className="h-3.5 w-3.5 text-gold-400/80" />
              <span>{activeTeam.leaderName}</span>
            </div>
            <span className="h-3.5 w-px bg-gold-500/25" />
            <div className="flex items-center gap-1.5 text-purple-200">
              <Building2 className="h-3.5 w-3.5 text-gold-400/80" />
              <span className="max-w-[180px] truncate">{activeTeam.college}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              aria-label="Team Profile"
              className="crystal-btn-glass h-10 w-10 rounded-xl p-0 text-gold-300"
            >
              <User className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="crystal-btn-glass h-10 px-4 text-xs uppercase tracking-[0.16em]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
        {/* Welcome Hero */}
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8 flex flex-col justify-between gap-5 lg:flex-row lg:items-end"
        >
          <div>
            <div className="mb-2 flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-500/30 bg-purple-900/40 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.24em] text-gold-300">
                <Sparkles className="h-3 w-3" />
                <span>Participant Portal</span>
              </span>
              <span className="rounded-full border border-gold-500/25 bg-charcoal-950/60 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-purple-200">
                {teamSubmissions.length} Meme{teamSubmissions.length === 1 ? "" : "s"} Submitted
              </span>
            </div>
            <h1 className="font-display text-3xl font-semibold tracking-[0.06em] gold-gradient-text sm:text-4xl">
              Welcome, {activeTeam.name}
            </h1>
            <p className="mt-2 max-w-2xl font-serif text-lg italic text-purple-200 sm:text-xl">
              {state.settings.announcementBanner}
            </p>
          </div>

          {/* Mobile/Tablet compact team identity card */}
          <div className="crystal-panel grid grid-cols-2 gap-3 rounded-2xl p-4 text-xs lg:hidden">
            <div>
              <p className="text-[10px] uppercase tracking-[0.18em] text-purple-300">Team ID</p>
              <p className="mt-0.5 font-semibold text-gold-300">{teamCodeDisplay}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-[0.18em] text-purple-300">Leader</p>
              <p className="mt-0.5 font-medium text-purple-100">{activeTeam.leaderName}</p>
            </div>
            <div className="col-span-2">
              <p className="text-[10px] uppercase tracking-[0.18em] text-purple-300">College</p>
              <p className="mt-0.5 font-medium text-purple-100">{activeTeam.college}</p>
            </div>
          </div>

          {/* Active Round Timer Selector Pills */}
          <div className="flex flex-wrap items-center gap-2">
            {([1, 2, 3] as RoundId[]).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveBroadcastRound(id)}
                className={cn(
                  "rounded-full border px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] transition-all",
                  activeRoundId === id
                    ? "border-gold-400/80 bg-gold-500/20 text-gold-200 shadow-[0_0_20px_-6px_rgba(243,191,76,0.55)]"
                    : "border-gold-500/20 bg-purple-900/35 text-purple-300 hover:border-gold-500/45 hover:text-gold-200"
                )}
              >
                Round {id} Timer
              </button>
            ))}
          </div>
        </motion.section>

        {/* Monumental Central Countdown Timer */}
        <motion.section
          initial={{ opacity: 0, y: 20, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ delay: 0.08, duration: 0.6 }}
          className="mb-14"
        >
          <CountdownTimer
            roundId={activeRoundId}
            roundTitle={state.rounds[activeRoundId].title}
            remainingSeconds={remaining}
            durationSeconds={activeTimer.durationSeconds}
            status={activeRoundEffective.phase === "closed" ? "completed" : activeTimer.status}
          />
          {activeRoundEffective.phase === "closed" && (
            <div className="mx-auto mt-5 max-w-4xl rounded-2xl border border-gold-500/45 bg-purple-900/50 px-5 py-3 text-center font-display text-xs font-semibold uppercase tracking-[0.24em] text-gold-200">
              ROUND ENDED – SUBMISSIONS CLOSED
            </div>
          )}
        </motion.section>

        {/* EXACTLY THREE ROUND CARDS — HORIZONTAL ROW ON DESKTOP */}
        <section aria-labelledby="rounds-heading" className="mb-14">
          <div className="mb-7 flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-gold-400/85">
                Competition Journey
              </p>
              <h2
                id="rounds-heading"
                className="mt-1 font-display text-2xl font-semibold tracking-[0.1em] gold-static-text sm:text-3xl"
              >
                The Three Crystal Rounds
              </h2>
            </div>
            <p className="text-xs text-purple-300">
              All registered teams participate whenever the admin starts a round.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-7">
            {([1, 2, 3] as RoundId[]).map((roundId) => {
              const round = state.rounds[roundId];
              const visualState = getRoundVisualState(roundId);
              const eff = getEffectiveRoundState(round, state.timers[roundId], serverNowMs);
              const shortlistedForNext =
                (roundId === 1 && activeTeam.roundProgress[1] === "shortlisted") ||
                (roundId === 2 && activeTeam.roundProgress[2] === "shortlisted");
              const shouldPlayUnlock =
                (roundId === 2 &&
                  activeTeam.roundProgress[2] === "eligible" &&
                  !activeTeam.unlockSeen[2]) ||
                (roundId === 3 &&
                  activeTeam.roundProgress[3] === "eligible" &&
                  !activeTeam.unlockSeen[3]);

              return (
                <RoundCrystalCard
                  key={roundId}
                  round={round}
                  visualState={visualState}
                  roundPhase={eff.phase}
                  shortlistedForNext={shortlistedForNext}
                  shouldPlayUnlock={shouldPlayUnlock}
                  reducedMotion={state.settings.reducedMotion}
                  onUnlockComplete={
                    roundId === 2 || roundId === 3
                      ? () => handleUnlockComplete(roundId)
                      : undefined
                  }
                  onOpen={handleOpenRound}
                  score={getTeamScoreForRound(roundId)}
                  publishedQuestionCount={
                    state.questions.filter(
                      (q) => q.roundId === roundId && q.status === "published"
                    ).length
                  }
                  submittedQuestionCount={
                    state.questions
                      .filter((q) => q.roundId === roundId && q.status === "published")
                      .filter((q) =>
                        teamSubmissions.some(
                          (s) => s.roundId === roundId && s.questionId === q.id
                        )
                      ).length
                  }
                />
              );
            })}
          </div>
        </section>

        {/* Published Results Showcase (Visible when Admin publishes results) */}
        <AnimatePresence>
          {state.settings.resultsPublished && (
            <motion.section
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              className="crystal-panel-strong crystal-refract mb-12 rounded-[2rem] p-6 sm:p-8"
            >
              <div className="relative z-10">
                <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-gold-400/60 bg-gold-500/20 text-gold-200">
                      <Trophy className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-[0.26em] text-gold-300">
                        Official Standings Published
                      </p>
                      <h2 className="font-display text-2xl font-semibold gold-static-text">
                        Championship Leaderboard
                      </h2>
                    </div>
                  </div>
                  {state.settings.winnerTeamId && (
                    <StatusBadge
                      variant="winner"
                      label={`Champion: ${
                        state.teams.find((t) => t.id === state.settings.winnerTeamId)?.name ??
                        "Winner Announced"
                      }`}
                    />
                  )}
                </div>

                {leaderboard.length === 0 ? (
                  <p className="py-8 text-center text-sm text-purple-300">
                    Official scores will appear here once judging is complete.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[600px] text-left text-sm">
                      <thead>
                        <tr className="border-b border-gold-500/20 text-[10px] uppercase tracking-[0.2em] text-purple-300">
                          <th className="py-3 pr-4">Rank</th>
                          <th className="py-3 pr-4">Team</th>
                          <th className="py-3 pr-4">R1</th>
                          <th className="py-3 pr-4">R2</th>
                          <th className="py-3 pr-4">R3</th>
                          <th className="py-3 pr-4">Total</th>
                          <th className="py-3">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {leaderboard.slice(0, 10).map((row) => (
                          <tr
                            key={row.team.id}
                            className={cn(
                              "border-b border-gold-500/10 last:border-0",
                              row.team.id === activeTeam.id && "bg-gold-500/8",
                              row.rank === 1 && "bg-gold-500/12"
                            )}
                          >
                            <td className="py-3.5 pr-4 font-display font-semibold text-gold-300">
                              {row.rank === 1 ? (
                                <span className="inline-flex items-center gap-1">
                                  <Crown className="h-4 w-4" /> 1
                                </span>
                              ) : (
                                `#${row.rank}`
                              )}
                            </td>
                            <td className="py-3.5 pr-4">
                              <p className="font-semibold text-purple-100">{row.team.name}</p>
                              <p className="text-[11px] text-purple-300">
                                {row.team.teamCode ?? row.team.id}
                              </p>
                            </td>
                            <td className="py-3.5 pr-4 tabular-nums-gold text-purple-200">
                              {row.round1Score ?? "—"}
                            </td>
                            <td className="py-3.5 pr-4 tabular-nums-gold text-purple-200">
                              {row.round2Score ?? "—"}
                            </td>
                            <td className="py-3.5 pr-4 tabular-nums-gold text-purple-200">
                              {row.round3Score ?? "—"}
                            </td>
                            <td className="py-3.5 pr-4 font-display font-semibold tabular-nums-gold text-gold-200">
                              {row.totalScore}
                            </td>
                            <td className="py-3.5">
                              <StatusBadge
                                variant={
                                  row.finalStatus === "Winner"
                                    ? "winner"
                                    : row.finalStatus === "Finalist"
                                    ? "finalist"
                                    : row.finalStatus === "Shortlisted"
                                    ? "shortlisted"
                                    : "active"
                                }
                                label={row.finalStatus}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </motion.section>
          )}
        </AnimatePresence>

        {/* Your Team Submissions Summary */}
        <section className="crystal-panel rounded-3xl p-6 sm:p-8">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold tracking-[0.12em] text-gold-200">
                Your Submission Atelier
              </h2>
              <p className="mt-0.5 text-xs text-purple-300">
                Recorded meme entries for {activeTeam.name} ({teamCodeDisplay})
              </p>
            </div>
            <span className="rounded-full border border-gold-500/25 bg-purple-900/40 px-3 py-1 text-xs text-gold-300">
              {teamSubmissions.length} Total Submitted
            </span>
          </div>

          {teamSubmissions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-gold-500/25 bg-charcoal-950/35 px-6 py-10 text-center">
              <Sparkles className="mx-auto mb-3 h-7 w-7 text-gold-400/70" />
              <p className="font-serif text-xl text-purple-100">No submissions recorded yet</p>
              <p className="mt-1 text-xs text-purple-300">
                Enter Round 1 – Meme Challenge above to upload your team’s debut piece.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {teamSubmissions.map((sub) => (
                <div
                  key={sub.id}
                  onClick={() =>
                    sub.questionSlot
                      ? router.push(`/rounds/${sub.roundId}/questions/${sub.questionSlot}`)
                      : handleOpenRound(sub.roundId)
                  }
                  className="crystal-panel group cursor-pointer overflow-hidden rounded-2xl transition-all hover:border-gold-400/60"
                >
                  <div className="relative aspect-[4/3] overflow-hidden bg-charcoal-950">
                    {sub.imageUrl ? (
                      <img
                        src={sub.imageUrl}
                        alt={sub.title}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-purple-300">
                        Preview unavailable
                      </div>
                    )}
                    <div className="absolute left-3 top-3">
                      <StatusBadge variant={sub.status} />
                    </div>
                  </div>
                  <div className="p-4">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold-300">
                      Round {sub.roundId}
                      {sub.questionSlot ? ` · Question ${sub.questionSlot}` : ""}
                    </p>
                    <p className="mt-1 truncate font-serif text-lg font-semibold text-purple-100">
                      {sub.title}
                    </p>
                    <p className="mt-1 text-[11px] text-purple-300">
                      {formatDateTime(sub.submittedAt)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Team Profile Slide-over Drawer */}
      <CrystalModal
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        title={activeTeam.name}
        subtitle={`Team ID: ${teamCodeDisplay} · ${activeTeam.college}`}
        variant="drawer"
      >
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge variant={activeTeam.registrationStatus} />
            <StatusBadge variant={activeTeam.loginStatus} />
          </div>

          <div className="crystal-panel rounded-2xl p-4">
            <p className="mb-3 flex items-center gap-2 font-display text-[11px] font-semibold uppercase tracking-[0.22em] text-gold-300">
              <Users className="h-3.5 w-3.5" />
              <span>Team Trio</span>
            </p>
            <ul className="space-y-2.5 text-sm">
              <li className="flex items-center justify-between border-b border-gold-500/12 pb-2">
                <span className="text-purple-200">{activeTeam.leaderName}</span>
                <span className="text-[10px] uppercase tracking-[0.2em] text-gold-300">Leader</span>
              </li>
              <li className="flex items-center justify-between border-b border-gold-500/12 pb-2">
                <span className="text-purple-200">{activeTeam.member2Name}</span>
                <span className="text-[10px] uppercase tracking-[0.2em] text-purple-300">
                  Member 2
                </span>
              </li>
              <li className="flex items-center justify-between">
                <span className="text-purple-200">{activeTeam.member3Name}</span>
                <span className="text-[10px] uppercase tracking-[0.2em] text-purple-300">
                  Member 3
                </span>
              </li>
            </ul>
          </div>

          <div className="crystal-panel rounded-2xl p-4 text-xs">
            <p className="mb-2 font-display text-[10px] font-semibold uppercase tracking-[0.22em] text-gold-300">
              Round Progress
            </p>
            <div className="space-y-2.5">
              {([1, 2, 3] as RoundId[]).map((r) => (
                <div key={r} className="flex items-center justify-between">
                  <span className="text-purple-200">{state.rounds[r].title}</span>
                  <span className="capitalize text-gold-300">{activeTeam.roundProgress[r]}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="text-xs text-purple-300">
            <p>Email: {activeTeam.email}</p>
            <p className="mt-1">Registered: {formatDateTime(activeTeam.registeredAt)}</p>
          </div>
        </div>
      </CrystalModal>
    </div>
  );
}
