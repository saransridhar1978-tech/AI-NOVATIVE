"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Clock, FileText, Lock, Sparkles } from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { cn, formatDateTime, type EffectiveRoundState } from "@/lib/utils";
import type { MemeSubmission, RoundId, RoundQuestion } from "@/types/competition";

interface RoundQuestionsPanelProps {
  roundId: RoundId;
  questions: RoundQuestion[];
  submissions: MemeSubmission[];
  roundPhase: EffectiveRoundState;
  statusBanner?: string | null;
}

export function RoundQuestionsPanel({
  roundId,
  questions,
  submissions,
  roundPhase,
  statusBanner,
}: RoundQuestionsPanelProps) {
  const published = questions
    .filter((q) => q.roundId === roundId && q.status === "published")
    .sort((a, b) => a.slotNumber - b.slotNumber);

  const expectedCount = roundId === 1 ? 5 : roundId === 2 ? 3 : 2;
  const heading =
    roundId === 1
      ? "Round 1 – Individual Questions"
      : roundId === 2
      ? "Round 2 – Individual Questions"
      : "Round 3 – Final Round Questions";

  const submittedCount = published.filter((q) =>
    submissions.some((s) => s.roundId === roundId && s.questionId === q.id)
  ).length;

  const isClosed = roundPhase === "closed";
  const isOpen = roundPhase === "open";

  return (
    <section className="mb-8">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-display text-[10px] font-semibold uppercase tracking-[0.26em] text-gold-300">
            Select A Question To Create &amp; Submit Your Meme
          </p>
          <h2 className="mt-1 font-display text-2xl font-semibold tracking-[0.06em] text-gold-200">
            {heading}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-gold-500/30 bg-purple-900/45 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-gold-200">
            {published.length > 0
              ? `${submittedCount} / ${published.length} Submitted`
              : `0 / ${expectedCount} Published`}
          </span>
        </div>
      </div>

      {statusBanner && (
        <div
          className={cn(
            "mb-5 flex items-center justify-center gap-2.5 rounded-2xl border px-5 py-3.5 text-center font-display text-xs font-semibold uppercase tracking-[0.22em]",
            isClosed
              ? "border-gold-500/50 bg-purple-900/55 text-gold-200"
              : "border-purple-300/35 bg-charcoal-950/60 text-purple-200"
          )}
        >
          <Lock className="h-4 w-4 text-gold-300" />
          <span>{statusBanner}</span>
        </div>
      )}

      {published.length === 0 ? (
        <div className="crystal-panel-strong rounded-[2rem] border border-dashed border-gold-500/35 px-6 py-14 text-center">
          <Sparkles className="mx-auto mb-3 h-7 w-7 text-gold-400/80" />
          <p className="font-serif text-2xl italic text-purple-100">
            Questions will be announced by the admin.
          </p>
          <p className="mt-2 text-xs text-purple-300">
            Once published, {expectedCount} individual question cards will appear here
            automatically.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {published.map((item) => {
            const sub = submissions.find(
              (s) => s.roundId === roundId && s.questionId === item.id
            );
            const isSubmitted = Boolean(sub);
            const href = `/rounds/${roundId}/questions/${item.slotNumber}`;

            return (
              <article
                key={item.id}
                className={cn(
                  "crystal-panel-strong crystal-refract group flex h-full flex-col justify-between rounded-[1.75rem] border p-5 transition-all duration-300 hover:-translate-y-1 sm:p-6",
                  isSubmitted
                    ? "border-gold-400/60 shadow-[0_18px_45px_-22px_rgba(243,191,76,0.42)]"
                    : "border-gold-500/28 hover:border-gold-400/55"
                )}
              >
                <div className="relative z-10">
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 rounded-xl border border-gold-400/45 bg-gold-500/14 px-3 py-1 font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-gold-200">
                      <FileText className="h-3.5 w-3.5 text-gold-300" />
                      <span>Question {String(item.slotNumber).padStart(2, "0")}</span>
                    </span>
                    <StatusBadge
                      variant={isSubmitted ? "submitted" : "pending"}
                      label={isSubmitted ? "Submitted" : "Not Submitted"}
                    />
                  </div>

                  <p className="text-sm leading-relaxed text-purple-100">{item.promptText}</p>

                  {sub && (
                    <div className="mt-4 overflow-hidden rounded-2xl border border-gold-500/30 bg-charcoal-950/60">
                      {sub.imageUrl && (
                        <div className="aspect-[16/10] w-full overflow-hidden">
                          <img
                            src={sub.imageUrl}
                            alt={sub.title}
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-[11px]">
                        <span className="truncate font-medium text-gold-200">{sub.title}</span>
                        <span className="shrink-0 text-purple-300">
                          {formatDateTime(sub.submittedAt)}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                <div className="relative z-10 mt-5 pt-1">
                  <div className="mb-3 flex items-center gap-1.5 text-[11px] text-purple-300">
                    {isSubmitted ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5 text-gold-400" />
                        <span>Meme submitted independently for Question {item.slotNumber}.</span>
                      </>
                    ) : (
                      <>
                        <Clock className="h-3.5 w-3.5 text-purple-300" />
                        <span>
                          {isClosed
                            ? "ROUND ENDED – SUBMISSIONS CLOSED"
                            : isOpen
                            ? "Ready for your meme entry."
                            : "Submissions open when admin starts this round."}
                        </span>
                      </>
                    )}
                  </div>

                  <Link
                    href={href}
                    className={cn(
                      "h-11 w-full text-xs font-semibold uppercase tracking-[0.18em]",
                      !isSubmitted && isOpen ? "crystal-btn-gold" : "crystal-btn-glass"
                    )}
                  >
                    <span>
                      {isSubmitted
                        ? isOpen
                          ? "View / Update Meme"
                          : "View Meme"
                        : isOpen
                        ? "Create Meme"
                        : "Open Question"}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
