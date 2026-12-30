"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import dynamic from "next/dynamic";
import { ArrowRight, CheckCircle2, Lock, Sparkles } from "lucide-react";
import { CrystalTiltCard } from "@/components/ui/CrystalTiltCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { cn, type EffectiveRoundState } from "@/lib/utils";
import type { ParticipantRoundState, RoundConfig, RoundId } from "@/types/competition";

const RoundCrystalScene = dynamic(
  () => import("@/components/three/RoundCrystalScene").then((m) => m.RoundCrystalScene),
  { ssr: false }
);

interface RoundCrystalCardProps {
  round: RoundConfig;
  visualState: ParticipantRoundState;
  shortlistedForNext?: boolean;
  shouldPlayUnlock?: boolean;
  reducedMotion?: boolean;
  onUnlockComplete?: () => void;
  onOpen: (roundId: RoundId) => void;
  score?: number | null;
  roundPhase?: EffectiveRoundState;
  publishedQuestionCount?: number;
  submittedQuestionCount?: number;
}

export function RoundCrystalCard({
  round,
  visualState,
  roundPhase,
  shortlistedForNext = false,
  shouldPlayUnlock = false,
  reducedMotion = false,
  onUnlockComplete,
  onOpen,
  score,
  publishedQuestionCount,
  submittedQuestionCount,
}: RoundCrystalCardProps) {
  const [unlockPhase, setUnlockPhase] = useState<"idle" | "rotate" | "burst" | "done">("idle");

  useEffect(() => {
    if (!shouldPlayUnlock) return;
    setUnlockPhase("rotate");
    const t1 = window.setTimeout(() => setUnlockPhase("burst"), 620);
    const t2 = window.setTimeout(() => {
      setUnlockPhase("done");
      onUnlockComplete?.();
    }, 1900);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [shouldPlayUnlock, onUnlockComplete]);

  const isLocked = roundPhase ? false : visualState === "locked";
  const isAvailable = roundPhase ? roundPhase === "open" && visualState !== "submitted" : visualState === "available";
  const isSubmitted = visualState === "submitted";
  const isCompleted = roundPhase ? roundPhase === "closed" : visualState === "completed";

  const statusNote =
    roundPhase === "closed"
      ? "ROUND ENDED – SUBMISSIONS CLOSED"
      : roundPhase === "not_started"
      ? "Round not started yet. View published questions while awaiting admin start."
      : isSubmitted
      ? shortlistedForNext
        ? "Shortlisted! Entries recorded."
        : "Submission received. Click to view or update while round is open."
      : "Open for all registered teams. Click to view questions and submit memes.";

  const canEnter = true;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 24 }}
      animate={{
        opacity: 1,
        y: 0,
        scale: unlockPhase === "burst" ? 1.045 : 1,
      }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      className="h-full"
    >
      <CrystalTiltCard
        intensity={isLocked ? 3 : 7}
        disabled={reducedMotion}
        className={cn(
          "group h-full rounded-[1.75rem]",
          isAvailable && "shadow-[0_24px_65px_-22px_rgba(243,191,76,0.34)]",
          unlockPhase === "burst" && "shadow-[0_0_70px_-10px_rgba(243,191,76,0.85)]"
        )}
      >
        <div
          className={cn(
            "crystal-refract relative flex h-full flex-col overflow-hidden rounded-[1.75rem] border p-5 transition-all duration-500 sm:p-6",
            isLocked
              ? "border-purple-400/20 bg-gradient-to-br from-charcoal-900/90 via-charcoal-800/86 to-purple-900/35 opacity-85"
              : isAvailable
              ? "border-gold-500/55 bg-gradient-to-br from-purple-700/30 via-charcoal-800/82 to-purple-900/48"
              : "border-gold-500/35 bg-gradient-to-br from-purple-800/32 via-charcoal-800/86 to-charcoal-900/90"
          )}
          style={{
            backdropFilter: "blur(22px) saturate(135%)",
            WebkitBackdropFilter: "blur(22px) saturate(135%)",
          }}
        >
          {/* Emerging golden light burst during unlock sequence */}
          <AnimatePresence>
            {(unlockPhase === "rotate" || unlockPhase === "burst") && (
              <motion.div
                initial={{ opacity: 0, scale: 0.4 }}
                animate={{
                  opacity: unlockPhase === "burst" ? [0.95, 0.2, 0] : 0.55,
                  scale: unlockPhase === "burst" ? 2.4 : 1.0,
                }}
                exit={{ opacity: 0 }}
                transition={{ duration: 1.0, ease: "easeOut" }}
                className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center rounded-[1.75rem]"
                style={{
                  background:
                    "radial-gradient(circle, rgba(254,246,228,0.85) 0%, rgba(243,191,76,0.55) 35%, rgba(107,88,124,0.22) 65%, transparent 80%)",
                }}
              />
            )}
          </AnimatePresence>

          {/* Header row */}
          <div className="relative z-10 mb-4 flex items-center justify-between gap-2">
            <span className="font-display text-[11px] font-semibold uppercase tracking-[0.26em] text-gold-300">
              {round.code}
            </span>
            <StatusBadge
              variant={
                roundPhase === "closed"
                  ? "closed"
                  : roundPhase === "not_started"
                  ? "waiting"
                  : shortlistedForNext
                  ? "shortlisted"
                  : visualState
              }
              label={
                roundPhase === "closed"
                  ? "Closed"
                  : roundPhase === "not_started"
                  ? "Not Started"
                  : shortlistedForNext
                  ? "Shortlisted"
                  : visualState
              }
            />
          </div>

          {/* 3D Crystal Sculpture Viewport */}
          <div className="relative z-10 mb-5 h-48 w-full overflow-hidden rounded-2xl border border-gold-500/25 bg-charcoal-950/60 sm:h-52">
            <RoundCrystalScene
              roundId={round.id}
              active={isAvailable}
              locked={isLocked}
              reducedMotion={reducedMotion}
              fallbackSrc={round.artworkPath}
            />

            {/* Lock overlay with rotating crystal unlock animation */}
            <AnimatePresence>
              {(isLocked || unlockPhase === "rotate") && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, scale: 1.25, filter: "blur(8px)" }}
                  transition={{ duration: 0.45 }}
                  className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center bg-charcoal-950/48 backdrop-blur-[3px]"
                >
                  <motion.div
                    animate={
                      unlockPhase === "rotate"
                        ? { rotate: 180, scale: [1, 1.25, 0.9] }
                        : { rotate: 0, scale: 1 }
                    }
                    transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                    className="flex h-16 w-16 items-center justify-center rounded-2xl border border-gold-500/45 bg-purple-900/75 text-gold-300 shadow-[0_0_32px_rgba(243,191,76,0.35)]"
                  >
                    <Lock className="h-7 w-7" />
                  </motion.div>
                  <span className="mt-3 text-[10px] font-semibold uppercase tracking-[0.26em] text-purple-200">
                    {unlockPhase === "rotate" ? "Unlocking Crystal..." : "Locked Stage"}
                  </span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Score pill if already evaluated */}
            {score !== null && score !== undefined && (
              <div className="absolute bottom-3 right-3 z-20 rounded-full border border-gold-400/60 bg-charcoal-950/85 px-3 py-1 text-xs font-semibold text-gold-200 backdrop-blur-md">
                Score: {score}/100
              </div>
            )}
          </div>

          {/* Copy */}
          <div className="relative z-10 flex flex-1 flex-col">
            <h3 className="font-display text-lg font-semibold leading-snug tracking-[0.08em] text-gold-200 sm:text-[1.16rem]">
              {round.title}
            </h3>
            <p className="mt-1 font-serif text-base italic text-purple-200/95">{round.subtitle}</p>
            <p className="mt-3 text-xs leading-relaxed text-purple-200/80">
              {round.themeDescription}
            </p>

            <div className="mt-5 flex items-center gap-2 rounded-xl border border-gold-500/16 bg-charcoal-950/40 px-3 py-2.5 text-[11px] text-purple-200">
              {isSubmitted || isCompleted ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-gold-400" />
              ) : isLocked ? (
                <Lock className="h-3.5 w-3.5 shrink-0 text-purple-300" />
              ) : (
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-gold-400" />
              )}
              <span>{statusNote}</span>
            </div>

            {!isLocked && publishedQuestionCount !== undefined && (
              <p className="mt-2.5 px-1 text-[11px] text-gold-300/90">
                {publishedQuestionCount > 0
                  ? `${submittedQuestionCount ?? 0} / ${publishedQuestionCount} Questions Submitted`
                  : "Questions will be announced by the admin."}
              </p>
            )}

            <div className="mt-5 pt-1">
              <button
                type="button"
                disabled={!canEnter}
                onClick={() => onOpen(round.id)}
                className={cn(
                  "h-11 w-full text-xs font-semibold uppercase tracking-[0.2em]",
                  isAvailable && round.enabled && round.status === "open"
                    ? "crystal-btn-gold"
                    : "crystal-btn-glass"
                )}
              >
                <span className="text-[11px]">
                  {roundPhase === "closed"
                    ? "Review Submissions"
                    : roundPhase === "not_started"
                    ? "View Questions"
                    : isSubmitted
                    ? "View / Update Memes"
                    : `Enter Round ${round.id}`}
                </span>
                {canEnter && <ArrowRight className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
        </div>
      </CrystalTiltCard>
    </motion.div>
  );
}
