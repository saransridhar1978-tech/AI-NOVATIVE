"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Gavel, Save, Sparkles } from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { cn } from "@/lib/utils";

const CRITERIA: Array<{
  key: "creativity" | "humour" | "relevance" | "originality";
  label: string;
  hint: string;
}> = [
  { key: "creativity", label: "Creativity Score", hint: "Visual invention & fresh framing" },
  { key: "humour", label: "Humour Score", hint: "Comedic timing & punchline impact" },
  { key: "relevance", label: "Relevance Score", hint: "Alignment with round theme & audience" },
  { key: "originality", label: "Originality Score", hint: "Unique voice & authentic execution" },
];

function JudgingStudioContent() {
  const searchParams = useSearchParams();
  const { state, currentAdmin, saveScore } = useDemoStore();
  const submissions = state.submissions;
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const requestedSub = searchParams.get("sub");
    if (!requestedSub) return;
    const foundIdx = submissions.findIndex((s) => s.id === requestedSub);
    if (foundIdx >= 0) setIndex(foundIdx);
  }, [searchParams, submissions]);

  const activeSub = submissions[index] ?? submissions[0];
  const activeTeam = activeSub
    ? state.teams.find((t) => t.id === activeSub.teamId) ?? null
    : null;
  const existingScore = activeSub ? state.scores[activeSub.id] : undefined;

  const [scores, setScores] = useState({
    creativity: 20,
    humour: 20,
    relevance: 20,
    originality: 20,
  });
  const [comments, setComments] = useState("");

  useEffect(() => {
    if (!activeSub) return;
    const saved = state.scores[activeSub.id];
    if (saved) {
      setScores({
        creativity: saved.creativity,
        humour: saved.humour,
        relevance: saved.relevance,
        originality: saved.originality,
      });
      setComments(saved.comments);
    } else {
      setScores({ creativity: 18, humour: 18, relevance: 18, originality: 18 });
      setComments("");
    }
  }, [activeSub, state.scores]);

  const totalScore = useMemo(
    () => scores.creativity + scores.humour + scores.relevance + scores.originality,
    [scores]
  );

  const handleSave = () => {
    if (!activeSub) return;
    saveScore({
      submissionId: activeSub.id,
      teamId: activeSub.teamId,
      roundId: activeSub.roundId,
      ...scores,
      comments,
      scoredBy: currentAdmin?.username ?? "admin",
    });
  };

  if (!activeSub) {
    return (
      <div className="crystal-panel mx-auto max-w-2xl rounded-3xl p-12 text-center text-sm text-purple-200">
        No meme submissions are currently available for judging.
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-gold-300">
            Evaluation Studio
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-[0.06em] gold-gradient-text">
            Judging and Scoring
          </h1>
          <p className="mt-1 text-sm text-purple-200/85">
            Four equal criteria calculated automatically out of 100 points.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={index <= 0}
            onClick={() => setIndex((i) => Math.max(0, i - 1))}
            className="crystal-btn-glass h-10 px-4 text-xs uppercase tracking-[0.14em]"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Previous</span>
          </button>
          <span className="px-2 text-xs font-semibold tabular-nums-gold text-gold-300">
            {index + 1} / {submissions.length}
          </span>
          <button
            type="button"
            disabled={index >= submissions.length - 1}
            onClick={() => setIndex((i) => Math.min(submissions.length - 1, i + 1))}
            className="crystal-btn-glass h-10 px-4 text-xs uppercase tracking-[0.14em]"
          >
            <span>Next</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Submission Selector Strip */}
      <div className="flex gap-2 overflow-x-auto pb-2">
        {submissions.map((sub, i) => {
          const isScored = Boolean(state.scores[sub.id]);
          return (
            <button
              key={sub.id}
              type="button"
              onClick={() => setIndex(i)}
              className={cn(
                "flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-xs transition-all",
                i === index
                  ? "border-gold-400/80 bg-gold-500/20 text-gold-200"
                  : "border-gold-500/18 bg-purple-900/35 text-purple-200 hover:border-gold-400/45"
              )}
            >
              <span className="text-[10px] font-semibold uppercase tracking-wider text-gold-300">
                R{sub.roundId}
                {sub.questionSlot ? `·Q${sub.questionSlot}` : ""}
              </span>
              <span className="max-w-[130px] truncate">{sub.title}</span>
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase",
                  isScored
                    ? "bg-gold-500/25 text-gold-200"
                    : "bg-purple-700/50 text-purple-300"
                )}
              >
                {isScored ? state.scores[sub.id].total : "New"}
              </span>
            </button>
          );
        })}
      </div>

      {/* Split Judging Console */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Prominent Meme Canvas */}
        <div className="crystal-panel-strong flex flex-col overflow-hidden rounded-[2rem] lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gold-500/18 px-6 py-4">
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-gold-300">
                Round {activeSub.roundId}
                {activeSub.questionSlot ? ` · Question ${activeSub.questionSlot}` : ""} ·{" "}
                {activeTeam?.teamCode ?? activeSub.teamId}
              </span>
              <h2 className="font-serif text-2xl font-semibold text-purple-100">
                {activeSub.title}
              </h2>
            </div>
            <StatusBadge variant={activeSub.status} />
          </div>
          <div className="flex flex-1 items-center justify-center bg-charcoal-950/75 p-5">
            {activeSub.imageUrl ? (
              <img
                src={activeSub.imageUrl}
                alt={activeSub.title}
                className="max-h-[480px] w-full rounded-2xl border border-gold-500/25 object-contain shadow-2xl"
              />
            ) : (
              <div className="flex h-64 items-center justify-center text-xs text-purple-300">
                Preview unavailable
              </div>
            )}
          </div>
          <div className="border-t border-gold-500/18 px-6 py-4 text-xs text-purple-200">
            <p className="font-semibold text-gold-200">
              {activeTeam?.name ?? activeSub.teamId} — {activeTeam?.college}
            </p>
            {activeSub.caption && (
              <p className="mt-1 italic text-purple-300">“{activeSub.caption}”</p>
            )}
          </div>
        </div>

        {/* Right: Scoring Matrix */}
        <div className="crystal-panel-strong crystal-refract rounded-[2rem] p-6 sm:p-7 lg:col-span-5">
          <div className="relative z-10 space-y-6">
            {/* Overall Score Gold Showcase */}
            <div className="flex items-center justify-between rounded-2xl border border-gold-400/45 bg-gradient-to-br from-purple-800/50 to-charcoal-950/85 p-5">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-gold-300">
                  Overall Score
                </p>
                <p className="mt-0.5 text-xs text-purple-300">
                  {existingScore
                    ? `Previously saved by @${existingScore.scoredBy}`
                    : "Pending evaluation"}
                </p>
              </div>
              <div className="text-right">
                <span className="font-display text-5xl font-semibold tabular-nums-gold gold-gradient-text">
                  {totalScore}
                </span>
                <span className="ml-1 font-display text-lg text-purple-300">/100</span>
              </div>
            </div>

            {/* Individual Scoring Sliders */}
            <div className="space-y-5">
              {CRITERIA.map((c) => (
                <div key={c.key}>
                  <div className="mb-1.5 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-200">
                        {c.label}
                      </p>
                      <p className="text-[11px] text-purple-300">{c.hint}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min={0}
                        max={25}
                        aria-label={c.label}
                        value={scores[c.key]}
                        onChange={(e) => {
                          const v = Math.max(0, Math.min(25, Number(e.target.value) || 0));
                          setScores((prev) => ({ ...prev, [c.key]: v }));
                        }}
                        className="crystal-input h-9 w-14 text-center text-sm font-semibold tabular-nums-gold text-gold-200"
                      />
                      <span className="text-xs text-purple-300">/25</span>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={25}
                    value={scores[c.key]}
                    onChange={(e) =>
                      setScores((prev) => ({ ...prev, [c.key]: Number(e.target.value) }))
                    }
                    className="crystal-slider"
                  />
                </div>
              ))}
            </div>

            {/* Judge Comments */}
            <div>
              <label className="mb-2 block text-[10px] font-semibold uppercase tracking-[0.22em] text-gold-300">
                Judge Comments
              </label>
              <textarea
                rows={3}
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                placeholder="Notes on visual wit, execution, and cultural timing..."
                className="crystal-input resize-none px-4 py-3 text-sm"
              />
            </div>

            {/* Action Buttons */}
            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={handleSave}
                className="crystal-btn-gold h-12 w-full text-xs uppercase tracking-[0.2em]"
              >
                {existingScore ? <Sparkles className="h-4 w-4" /> : <Save className="h-4 w-4" />}
                <span>{existingScore ? "Update Score" : "Save Score"}</span>
              </button>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={index <= 0}
                  onClick={() => setIndex((i) => Math.max(0, i - 1))}
                  className="crystal-btn-glass h-10 text-xs"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>Previous Entry</span>
                </button>
                <button
                  type="button"
                  disabled={index >= submissions.length - 1}
                  onClick={() => setIndex((i) => Math.min(submissions.length - 1, i + 1))}
                  className="crystal-btn-glass h-10 text-xs"
                >
                  <span>Next Entry</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="flex items-center justify-center gap-1.5 pt-1 text-[10px] uppercase tracking-[0.18em] text-purple-300">
                <Gavel className="h-3 w-3 text-gold-400/75" />
                <span>Synced live to leaderboard rankings</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function JudgingAndScoringPage() {
  return (
    <Suspense
      fallback={
        <div className="crystal-panel mx-auto max-w-2xl rounded-3xl p-12 text-center text-sm text-purple-200">
          Loading judging studio...
        </div>
      }
    >
      <JudgingStudioContent />
    </Suspense>
  );
}
