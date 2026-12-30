"use client";

import React, { use, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import { ArrowLeft, Lock, ScrollText, Sparkles } from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";
import { BrandMark } from "@/components/ui/BrandMark";
import { CountdownTimer } from "@/components/ui/CountdownTimer";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { RoundQuestionsPanel } from "@/components/rounds/RoundQuestionsPanel";
import { formatDateTime } from "@/lib/utils";
import type { RoundId } from "@/types/competition";

const CrystalBackdrop = dynamic(
  () => import("@/components/three/CrystalBackdrop").then((m) => m.CrystalBackdrop),
  { ssr: false }
);

export default function RoundQuestionsOverviewPage({
  params,
}: {
  params: Promise<{ roundId: string }>;
}) {
  const { roundId: rawId } = use(params);
  const parsedId = Number(rawId);
  const validRoundId: RoundId = parsedId === 2 ? 2 : parsedId === 3 ? 3 : 1;

  const router = useRouter();
  const { state, hydrated, currentTeam, getRemainingSeconds } = useDemoStore();

  useEffect(() => {
    if (hydrated && !currentTeam && state.session.role === "guest") {
      router.replace("/");
    }
  }, [hydrated, currentTeam, state.session.role, router]);

  const teamSubmissions = useMemo(
    () =>
      currentTeam
        ? state.submissions.filter(
            (s) => s.teamId === currentTeam.id && s.roundId === validRoundId
          )
        : [],
    [state.submissions, currentTeam, validRoundId]
  );

  if (!hydrated || !currentTeam) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="crystal-panel rounded-2xl px-8 py-6 text-center">
          <Sparkles className="mx-auto mb-2 h-6 w-6 animate-pulse text-gold-400" />
          <p className="font-display text-xs uppercase tracking-[0.26em] text-gold-200">
            Loading Round Questions...
          </p>
        </div>
      </div>
    );
  }

  const team = currentTeam;
  const teamCodeDisplay = team.teamCode ?? team.id;
  const round = state.rounds[validRoundId];
  const timer = state.timers[validRoundId];
  const remaining = getRemainingSeconds(validRoundId);

  const isLocked = team.roundProgress[validRoundId] === "locked" && teamSubmissions.length === 0;
  const deadlineMs = round.deadlineIso ? new Date(round.deadlineIso).getTime() : NaN;
  const isPastDeadline = !Number.isNaN(deadlineMs) && Date.now() > deadlineMs;
  const isClosed = !round.enabled || round.status !== "open" || isPastDeadline;

  const legacySub = teamSubmissions.find((s) => !s.questionId);

  return (
    <div className="relative min-h-screen overflow-x-clip pb-20">
      <CrystalBackdrop
        enabled={state.settings.particlesEnabled}
        reducedMotion={state.settings.reducedMotion}
        variant="dashboard"
      />

      {/* Sticky Glass Header */}
      <header className="sticky top-0 z-30 border-b border-gold-500/18 bg-charcoal-900/74 backdrop-blur-2xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4">
            <Link
              href="/dashboard"
              className="crystal-btn-glass h-10 px-4 text-xs uppercase tracking-[0.16em]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Dashboard</span>
            </Link>
            <div className="hidden sm:block">
              <BrandMark size="sm" showSubtitle={false} />
            </div>
          </div>

          <CountdownTimer
            roundId={validRoundId}
            roundTitle={round.title}
            remainingSeconds={remaining}
            durationSeconds={timer.durationSeconds}
            status={timer.status}
            compact
          />
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
        {/* Round Hero Header */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end"
        >
          <div>
            <div className="mb-2 flex flex-wrap items-center gap-2.5">
              <span className="font-display text-[11px] font-semibold uppercase tracking-[0.26em] text-gold-300">
                {round.code}
              </span>
              <StatusBadge
                variant={
                  isLocked
                    ? "locked"
                    : isClosed
                    ? "closed"
                    : teamSubmissions.length > 0
                    ? "submitted"
                    : "available"
                }
                label={
                  isLocked
                    ? "Locked"
                    : isPastDeadline
                    ? "Deadline Passed"
                    : isClosed
                    ? "Closed"
                    : teamSubmissions.length > 0
                    ? "In Progress"
                    : "Open"
                }
              />
            </div>
            <h1 className="font-display text-3xl font-semibold tracking-[0.08em] gold-gradient-text sm:text-4xl">
              {round.title}
            </h1>
            <p className="mt-1 font-serif text-lg italic text-purple-200">{round.subtitle}</p>
          </div>

          <div className="crystal-panel flex flex-wrap items-center gap-4 rounded-2xl px-5 py-3 text-xs">
            <div>
              <span className="block text-[10px] uppercase tracking-[0.18em] text-purple-300">
                Team
              </span>
              <span className="font-semibold text-gold-200">
                {team.name} ({teamCodeDisplay})
              </span>
            </div>
            <span className="h-7 w-px bg-gold-500/20" />
            <div>
              <span className="block text-[10px] uppercase tracking-[0.18em] text-purple-300">
                Deadline
              </span>
              <span className="font-medium text-purple-100">
                {round.deadlineIso ? formatDateTime(round.deadlineIso) : "To be announced"}
              </span>
            </div>
          </div>
        </motion.div>

        {isLocked ? (
          <div className="crystal-panel-strong rounded-[2rem] p-10 text-center">
            <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-3xl border border-gold-500/40 bg-purple-900/55 text-gold-300">
              <Lock className="h-9 w-9" />
            </div>
            <h2 className="font-display text-2xl font-semibold text-gold-200">
              This Round Is Currently Locked
            </h2>
            <p className="mx-auto mt-3 max-w-md text-sm text-purple-200">
              Complete Round {validRoundId - 1} and wait for the administration panel to shortlist
              your team before viewing questions and uploading to {round.title}.
            </p>
            <Link
              href="/dashboard"
              className="crystal-btn-gold mt-7 h-11 px-7 text-xs uppercase tracking-[0.2em]"
            >
              Return to Dashboard
            </Link>
          </div>
        ) : (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
            <RoundQuestionsPanel
              roundId={validRoundId}
              questions={state.questions}
              submissions={teamSubmissions}
              isClosed={isClosed}
              isPastDeadline={isPastDeadline}
            />

            {legacySub && (
              <div className="crystal-panel mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5 text-xs">
                <div>
                  <p className="font-semibold uppercase tracking-[0.16em] text-gold-300">
                    Prior Round Entry Recorded
                  </p>
                  <p className="mt-1 text-purple-100">
                    “{legacySub.title}” · {formatDateTime(legacySub.submittedAt)}
                  </p>
                </div>
                <StatusBadge variant={legacySub.status} />
              </div>
            )}

            {/* Competition Instructions Crystal Card */}
            <div className="crystal-panel rounded-3xl p-6">
              <div className="mb-3 flex items-center gap-2 font-display text-xs font-semibold uppercase tracking-[0.22em] text-gold-300">
                <ScrollText className="h-4 w-4" />
                <span>Competition Instructions</span>
              </div>
              <p className="text-sm leading-relaxed text-purple-200/90">{round.instructions}</p>
              <p className="mt-4 border-t border-gold-500/15 pt-3 text-[11px] text-purple-300">
                Each question has its own independent meme submission. Uploading a meme for one
                question never overwrites or marks another question as submitted.
              </p>
            </div>
          </motion.div>
        )}
      </main>
    </div>
  );
}
