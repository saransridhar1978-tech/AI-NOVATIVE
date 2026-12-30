"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, FileText, Lock, Pencil, Save, Send, Sparkles, X } from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";
import { ConfirmCrystalModal } from "@/components/ui/CrystalModal";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { cn, formatDateTime } from "@/lib/utils";
import type { RoundId, RoundQuestion } from "@/types/competition";

interface RoundSectionMeta {
  id: RoundId;
  count: number;
  labelSingular: string;
  labelPlural: string;
  heading: string;
  subtitle: string;
}

const ROUND_SECTIONS: RoundSectionMeta[] = [
  {
    id: 1,
    count: 5,
    labelSingular: "Theme",
    labelPlural: "Themes",
    heading: "Round 1 – Five Questions",
    subtitle: "Enter exactly five individual questions/themes for Round 1 – Meme Challenge.",
  },
  {
    id: 2,
    count: 3,
    labelSingular: "Question",
    labelPlural: "Questions",
    heading: "Round 2 – Three Questions",
    subtitle: "Enter exactly three individual questions for shortlisted Round 2 teams.",
  },
  {
    id: 3,
    count: 2,
    labelSingular: "Question",
    labelPlural: "Questions",
    heading: "Round 3 – Two Questions",
    subtitle: "Enter exactly two individual championship questions for Round 3 finalists.",
  },
];

function buildSlotArray(rows: RoundQuestion[], count: number): string[] {
  const arr = Array.from({ length: count }, () => "");
  rows.forEach((row) => {
    if (row.slotNumber >= 1 && row.slotNumber <= count) {
      arr[row.slotNumber - 1] = row.promptText;
    }
  });
  return arr;
}

function getPreferredRows(
  allQuestions: RoundQuestion[],
  roundId: RoundId
): { draftRows: RoundQuestion[]; publishedRows: RoundQuestion[]; editorRows: RoundQuestion[] } {
  const forRound = allQuestions.filter((q) => q.roundId === roundId);
  const draftRows = forRound
    .filter((q) => q.status === "draft")
    .sort((a, b) => a.slotNumber - b.slotNumber);
  const publishedRows = forRound
    .filter((q) => q.status === "published")
    .sort((a, b) => a.slotNumber - b.slotNumber);
  return {
    draftRows,
    publishedRows,
    editorRows: draftRows.length > 0 ? draftRows : publishedRows,
  };
}

function QuestionManagementContent() {
  const searchParams = useSearchParams();
  const focusedRoundParam = Number(searchParams.get("round"));
  const focusedRound: RoundId | null =
    focusedRoundParam === 1 || focusedRoundParam === 2 || focusedRoundParam === 3
      ? focusedRoundParam
      : null;

  const { state, hydrated, backendMode, saveRoundQuestionsAsync } = useDemoStore();

  const [values, setValues] = useState<Record<RoundId, string[]>>({
    1: Array.from({ length: 5 }, () => ""),
    2: Array.from({ length: 3 }, () => ""),
    3: Array.from({ length: 2 }, () => ""),
  });
  const [editing, setEditing] = useState<Record<RoundId, boolean>>({
    1: false,
    2: false,
    3: false,
  });
  const [errors, setErrors] = useState<Record<RoundId, string | null>>({
    1: null,
    2: null,
    3: null,
  });
  const [saving, setSaving] = useState<Record<RoundId, "draft" | "publish" | null>>({
    1: null,
    2: null,
    3: null,
  });
  const [confirmPublishRound, setConfirmPublishRound] = useState<RoundSectionMeta | null>(null);

  const grouped = useMemo(() => {
    return {
      1: getPreferredRows(state.questions, 1),
      2: getPreferredRows(state.questions, 2),
      3: getPreferredRows(state.questions, 3),
    };
  }, [state.questions]);

  // Sync non-editing round fields cleanly from persisted Supabase state
  useEffect(() => {
    setValues((prev) => {
      const next = { ...prev };
      ROUND_SECTIONS.forEach((sec) => {
        if (!editing[sec.id]) {
          next[sec.id] = buildSlotArray(grouped[sec.id].editorRows, sec.count);
        }
      });
      return next;
    });
  }, [grouped, editing]);

  const handleChange = (roundId: RoundId, idx: number, text: string) => {
    setValues((prev) => {
      const copy = [...prev[roundId]];
      copy[idx] = text;
      return { ...prev, [roundId]: copy };
    });
    setErrors((prev) => ({ ...prev, [roundId]: null }));
  };

  const handleStartEdit = (roundId: RoundId) => {
    setEditing((prev) => ({ ...prev, [roundId]: true }));
    setErrors((prev) => ({ ...prev, [roundId]: null }));
  };

  const handleCancelEdit = (sec: RoundSectionMeta) => {
    setValues((prev) => ({
      ...prev,
      [sec.id]: buildSlotArray(grouped[sec.id].editorRows, sec.count),
    }));
    setEditing((prev) => ({ ...prev, [sec.id]: false }));
    setErrors((prev) => ({ ...prev, [sec.id]: null }));
  };

  const handleSaveDraft = async (sec: RoundSectionMeta) => {
    setErrors((prev) => ({ ...prev, [sec.id]: null }));
    setSaving((prev) => ({ ...prev, [sec.id]: "draft" }));
    const res = await saveRoundQuestionsAsync(sec.id, "save_draft", values[sec.id]);
    setSaving((prev) => ({ ...prev, [sec.id]: null }));
    if (!res.ok) {
      setErrors((prev) => ({ ...prev, [sec.id]: res.error ?? "Unable to save draft." }));
      return;
    }
    setEditing((prev) => ({ ...prev, [sec.id]: false }));
  };

  const handleSaveQuestions = async (sec: RoundSectionMeta) => {
    setErrors((prev) => ({ ...prev, [sec.id]: null }));
    const list = values[sec.id];
    const missingIdx = list.findIndex((item) => item.trim().length === 0);
    if (missingIdx >= 0) {
      setErrors((prev) => ({
        ...prev,
        [sec.id]: `Question ${missingIdx + 1} is required before saving all ${sec.count} questions. Use Save Draft for partial progress.`,
      }));
      return;
    }
    setSaving((prev) => ({ ...prev, [sec.id]: "draft" }));
    const res = await saveRoundQuestionsAsync(sec.id, "save_draft", list);
    setSaving((prev) => ({ ...prev, [sec.id]: null }));
    if (!res.ok) {
      setErrors((prev) => ({ ...prev, [sec.id]: res.error ?? "Unable to save questions." }));
      return;
    }
    setEditing((prev) => ({ ...prev, [sec.id]: false }));
  };

  useEffect(() => {
    if (!hydrated || !focusedRound) return;
    const el = document.getElementById(`question-round-${focusedRound}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [hydrated, focusedRound]);

  const handleRequestPublish = (sec: RoundSectionMeta) => {
    setErrors((prev) => ({ ...prev, [sec.id]: null }));
    const list = values[sec.id];
    const missingIdx = list.findIndex((item) => item.trim().length === 0);
    if (missingIdx >= 0) {
      setErrors((prev) => ({
        ...prev,
        [sec.id]: `${sec.labelSingular} ${missingIdx + 1} is required before publishing ${sec.heading}.`,
      }));
      return;
    }
    const overIdx = list.findIndex((item) => item.trim().length > 600);
    if (overIdx >= 0) {
      setErrors((prev) => ({
        ...prev,
        [sec.id]: `${sec.labelSingular} ${overIdx + 1} must be 600 characters or fewer.`,
      }));
      return;
    }
    setConfirmPublishRound(sec);
  };

  const handleConfirmPublish = async () => {
    if (!confirmPublishRound) return;
    const sec = confirmPublishRound;
    setSaving((prev) => ({ ...prev, [sec.id]: "publish" }));
    const res = await saveRoundQuestionsAsync(sec.id, "publish", values[sec.id]);
    setSaving((prev) => ({ ...prev, [sec.id]: null }));
    if (!res.ok) {
      setErrors((prev) => ({ ...prev, [sec.id]: res.error ?? "Unable to publish questions." }));
      return;
    }
    setEditing((prev) => ({ ...prev, [sec.id]: false }));
  };

  if (!hydrated) return null;

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-gold-300">
            Prompt Curation
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-[0.06em] gold-gradient-text">
            Question Management
          </h1>
          <p className="mt-1 text-sm text-purple-200/85">
            Draft, publish, and update official round prompts. Participants can only view published
            prompts for rounds unlocked for their team.
          </p>
        </div>
        <span className="rounded-full border border-gold-500/30 bg-purple-900/40 px-4 py-1.5 text-xs text-gold-200">
          5 R1 Themes · 3 R2 Questions · 2 Final Questions
        </span>
      </div>

      {backendMode !== "supabase" && (
        <div className="rounded-2xl border border-dashed border-gold-500/55 bg-purple-900/35 px-5 py-4 text-xs text-gold-200">
          Live database connection is required to save and publish round questions.
        </div>
      )}

      <div className="space-y-7">
        {ROUND_SECTIONS.map((sec) => {
          const { draftRows, publishedRows, editorRows } = grouped[sec.id];
          const hasPublished = publishedRows.length === sec.count;
          const hasDraft = draftRows.length > 0;
          const isLockedReadOnly = hasPublished && !editing[sec.id] && !hasDraft;
          const isEditable = !isLockedReadOnly;
          const isSaving = saving[sec.id] !== null;

          const latestAuditRow = [...editorRows].sort(
            (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
          )[0];
          const publishedAt = publishedRows[0]?.publishedAt ?? null;
          const filledCount = values[sec.id].filter((v) => v.trim().length > 0).length;

          return (
            <section
              key={sec.id}
              id={`question-round-${sec.id}`}
              className={cn(
                "crystal-panel-strong crystal-refract scroll-mt-24 rounded-[2rem] p-6 sm:p-7",
                focusedRound === sec.id &&
                  "border-gold-400/70 shadow-[0_0_40px_-14px_rgba(243,191,76,0.45)]"
              )}
            >
              <div className="relative z-10 space-y-5">
                {/* Header */}
                <div className="flex flex-col justify-between gap-4 border-b border-gold-500/18 pb-4 sm:flex-row sm:items-start">
                  <div className="flex items-start gap-3.5">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-gold-500/40 bg-purple-900/55 text-gold-300">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h2 className="font-display text-xl font-semibold tracking-[0.06em] text-gold-200">
                          {sec.heading}
                        </h2>
                        {hasPublished && hasDraft ? (
                          <StatusBadge variant="pending" label="Published · Draft Updates" />
                        ) : hasPublished ? (
                          <StatusBadge variant="approved" label="Published" />
                        ) : hasDraft ? (
                          <StatusBadge variant="waiting" label="Draft" />
                        ) : (
                          <StatusBadge variant="locked" label="Not Published" />
                        )}
                      </div>
                      <p className="mt-1 text-xs text-purple-300">{sec.subtitle}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-purple-300/85">
                        <span>
                          Filled:{" "}
                          <strong className="text-gold-300">
                            {filledCount} / {sec.count}
                          </strong>
                        </span>
                        {latestAuditRow?.updatedByUsername && (
                          <span>
                            Last updated by{" "}
                            <strong className="text-purple-100">
                              @{latestAuditRow.updatedByUsername}
                            </strong>{" "}
                            · {formatDateTime(latestAuditRow.updatedAt)}
                          </span>
                        )}
                        {publishedAt && (
                          <span>Published: {formatDateTime(publishedAt)}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {isLockedReadOnly && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-500/28 bg-charcoal-950/60 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-purple-200">
                      <Lock className="h-3 w-3 text-gold-300" />
                      <span>Live Read-Only</span>
                    </span>
                  )}
                </div>

                {/* Note when editing on top of already-published questions */}
                {hasPublished && hasDraft && (
                  <div className="rounded-xl border border-gold-500/35 bg-gold-500/10 px-4 py-2.5 text-xs text-gold-200">
                    Unpublished draft edits are saved privately. Participants continue to see the
                    previously published version until you click{" "}
                    <strong>Publish Questions</strong>.
                  </div>
                )}

                {/* Exact N Question/Theme Input Fields */}
                <div className="space-y-4">
                  {values[sec.id].map((val, idx) => (
                    <div key={`${sec.id}-${idx}`} className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <label
                          htmlFor={`round-${sec.id}-q-${idx + 1}`}
                          className="font-semibold uppercase tracking-[0.18em] text-gold-300"
                        >
                          Question {idx + 1}
                        </label>
                        <span className="text-purple-300/80">{val.length} / 600</span>
                      </div>
                      <textarea
                        id={`round-${sec.id}-q-${idx + 1}`}
                        rows={2}
                        maxLength={600}
                        disabled={!isEditable || isSaving}
                        value={val}
                        onChange={(e) => handleChange(sec.id, idx, e.target.value)}
                        placeholder={`Enter ${sec.labelSingular.toLowerCase()} ${idx + 1} for ${
                          state.rounds[sec.id].title
                        }...`}
                        className={cn(
                          "crystal-input resize-y px-4 py-3 text-sm leading-relaxed",
                          !isEditable && "cursor-default opacity-80"
                        )}
                      />
                    </div>
                  ))}
                </div>

                {errors[sec.id] && (
                  <div className="rounded-xl border border-dashed border-gold-500/65 bg-purple-900/45 px-4 py-2.5 text-xs text-gold-200">
                    {errors[sec.id]}
                  </div>
                )}

                {/* Action Bar */}
                <div className="flex flex-wrap items-center justify-end gap-3 border-t border-gold-500/16 pt-4">
                  {isLockedReadOnly ? (
                    <button
                      type="button"
                      onClick={() => handleStartEdit(sec.id)}
                      className="crystal-btn-gold h-10 px-5 text-xs uppercase tracking-[0.16em]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Edit Questions</span>
                    </button>
                  ) : (
                    <>
                      {(editing[sec.id] && hasPublished) && (
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => handleCancelEdit(sec)}
                          className="crystal-btn-glass h-10 px-4 text-xs uppercase tracking-[0.16em]"
                        >
                          <X className="h-3.5 w-3.5" />
                          <span>Cancel</span>
                        </button>
                      )}
                      {hasPublished && !editing[sec.id] && (
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => handleStartEdit(sec.id)}
                          className="crystal-btn-glass h-10 px-4 text-xs uppercase tracking-[0.16em]"
                        >
                          <Pencil className="h-3.5 w-3.5 text-gold-300" />
                          <span>Edit Questions</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isSaving || backendMode !== "supabase"}
                        onClick={() => void handleSaveDraft(sec)}
                        className="crystal-btn-glass h-10 px-4 text-xs uppercase tracking-[0.16em]"
                      >
                        <Save className="h-3.5 w-3.5 text-purple-200" />
                        <span>
                          {saving[sec.id] === "draft" ? "Saving..." : "Save Draft"}
                        </span>
                      </button>
                      <button
                        type="button"
                        disabled={isSaving || backendMode !== "supabase"}
                        onClick={() => void handleSaveQuestions(sec)}
                        className="crystal-btn-glass h-10 px-5 text-xs uppercase tracking-[0.16em] text-gold-200"
                      >
                        <Save className="h-3.5 w-3.5 text-gold-300" />
                        <span>Save Questions</span>
                      </button>
                      <button
                        type="button"
                        disabled={isSaving || backendMode !== "supabase"}
                        onClick={() => handleRequestPublish(sec)}
                        className="crystal-btn-gold h-10 px-6 text-xs uppercase tracking-[0.16em]"
                      >
                        {hasPublished ? (
                          <Sparkles className="h-3.5 w-3.5" />
                        ) : (
                          <Send className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {saving[sec.id] === "publish"
                            ? "Publishing..."
                            : "Publish Questions"}
                        </span>
                      </button>
                    </>
                  )}
                </div>

                {/* Published indicator footer */}
                {hasPublished && !hasDraft && (
                  <p className="flex items-center gap-1.5 text-[11px] text-purple-300">
                    <CheckCircle2 className="h-3.5 w-3.5 text-gold-400" />
                    <span>
                      All {sec.count} {sec.labelPlural.toLowerCase()} are live for eligible Round{" "}
                      {sec.id} participants.
                    </span>
                  </p>
                )}
              </div>
            </section>
          );
        })}
      </div>

      {/* Publish / Replace Confirmation Modal */}
      <ConfirmCrystalModal
        open={Boolean(confirmPublishRound)}
        onClose={() => setConfirmPublishRound(null)}
        onConfirm={() => void handleConfirmPublish()}
        title={
          confirmPublishRound &&
          grouped[confirmPublishRound.id].publishedRows.length === confirmPublishRound.count
            ? `Replace Published ${confirmPublishRound.heading}?`
            : `Publish ${confirmPublishRound?.heading ?? "Questions"}?`
        }
        description={
          confirmPublishRound
            ? grouped[confirmPublishRound.id].publishedRows.length === confirmPublishRound.count
              ? `This will immediately replace the currently published ${confirmPublishRound.count} ${confirmPublishRound.labelPlural.toLowerCase()} visible to eligible Round ${confirmPublishRound.id} participants.`
              : `This will immediately make all ${confirmPublishRound.count} ${confirmPublishRound.labelPlural.toLowerCase()} visible to eligible Round ${confirmPublishRound.id} participants.`
            : ""
        }
        confirmLabel={
          confirmPublishRound &&
          grouped[confirmPublishRound.id].publishedRows.length === confirmPublishRound.count
            ? "Replace & Publish"
            : "Confirm & Publish"
        }
      />
    </div>
  );
}

export default function QuestionManagementPage() {
  return (
    <Suspense
      fallback={
        <div className="crystal-panel mx-auto max-w-2xl rounded-3xl p-12 text-center text-sm text-purple-200">
          Loading question management...
        </div>
      }
    >
      <QuestionManagementContent />
    </Suspense>
  );
}
