"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  CalendarClock,
  CheckSquare,
  Clock,
  FileText,
  Images,
  Lock,
  Play,
  Power,
  ScrollText,
  Users,
  XCircle,
} from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";
import { ConfirmCrystalModal, CrystalModal } from "@/components/ui/CrystalModal";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatHMS, getEffectiveRoundState } from "@/lib/utils";
import type { RoundId } from "@/types/competition";

type PendingConfirm = {
  title: string;
  description: string;
  confirmLabel: string;
  action: () => void;
} | null;

export default function RoundManagementPage() {
  const {
    state,
    getRemainingSeconds,
    getServerNowMs,
    startRoundAsync,
    closeRoundAsync,
    updateRoundConfig,
    rejectTeamInRound,
    pushToast,
  } = useDemoStore();
  const [confirm, setConfirm] = useState<PendingConfirm>(null);

  const [draftMinutes, setDraftMinutes] = useState<Record<RoundId, string>>({
    1: "60",
    2: "30",
    3: "30",
  });
  const [busyRound, setBusyRound] = useState<RoundId | null>(null);

  useEffect(() => {
    setDraftMinutes({
      1: String(Math.max(1, Math.round(state.timers[1].durationSeconds / 60))),
      2: String(Math.max(1, Math.round(state.timers[2].durationSeconds / 60))),
      3: String(Math.max(1, Math.round(state.timers[3].durationSeconds / 60))),
    });
  }, [
    state.timers[1].durationSeconds,
    state.timers[2].durationSeconds,
    state.timers[3].durationSeconds,
  ]);

  const [editInstructionsRound, setEditInstructionsRound] = useState<RoundId | null>(null);
  const [instructionsDraft, setInstructionsDraft] = useState("");

  const [editDeadlineRound, setEditDeadlineRound] = useState<RoundId | null>(null);
  const [deadlineDraft, setDeadlineDraft] = useState("");

  const [rejectModalRound, setRejectModalRound] = useState<RoundId | null>(null);

  const openInstructions = (roundId: RoundId) => {
    setInstructionsDraft(state.rounds[roundId].instructions);
    setEditInstructionsRound(roundId);
  };

  const openDeadline = (roundId: RoundId) => {
    const iso = state.rounds[roundId].deadlineIso;
    const parsed = iso ? new Date(iso) : new Date(Date.now() + 2 * 3_600_000);
    const safeDate = Number.isNaN(parsed.getTime())
      ? new Date(Date.now() + 2 * 3_600_000)
      : parsed;
    setDeadlineDraft(safeDate.toISOString().slice(0, 16));
    setEditDeadlineRound(roundId);
  };

  const serverNowMs = getServerNowMs();

  return (
    <div className="mx-auto max-w-7xl space-y-7">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-gold-300">
          Stage Controls
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold tracking-[0.06em] gold-gradient-text">
          Round Management
        </h1>
        <p className="mt-1 text-sm text-purple-200/85">
          Configure questions, instructions, and timer duration. Starting a round opens it to all
          registered teams with an automatic server-side countdown and auto-close at zero.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {([1, 2, 3] as RoundId[]).map((roundId) => {
          const round = state.rounds[roundId];
          const timer = state.timers[roundId];
          const remaining = getRemainingSeconds(roundId);
          const { formatted } = formatHMS(remaining);
          const effective = getEffectiveRoundState(round, timer, serverNowMs);
          const subs = state.submissions.filter((s) => s.roundId === roundId);
          const publishedQCount = state.questions.filter(
            (q) => q.roundId === roundId && q.status === "published"
          ).length;
          const expectedQCount = roundId === 1 ? 5 : roundId === 2 ? 3 : 2;
          const participants = state.teams.filter((t) => t.registrationStatus === "active");
          const isBusy = busyRound === roundId;

          const statusLabel =
            effective.phase === "open"
              ? "Open"
              : effective.phase === "closed"
              ? "Closed"
              : "Not Started";

          return (
            <section
              key={roundId}
              className="crystal-panel-strong crystal-refract flex flex-col overflow-hidden rounded-[2rem]"
            >
              <div className="relative h-44 overflow-hidden border-b border-gold-500/20">
                <img
                  src={round.artworkPath}
                  alt={round.title}
                  className="h-full w-full object-cover opacity-80"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-charcoal-900 via-charcoal-900/35 to-transparent" />
                <div className="absolute left-5 right-5 top-4 flex items-center justify-between gap-2">
                  <span className="font-display text-[11px] font-semibold uppercase tracking-[0.24em] text-gold-300">
                    {round.code}
                  </span>
                  <div className="flex flex-wrap justify-end gap-1.5">
                    <StatusBadge
                      variant={
                        effective.phase === "open"
                          ? "open"
                          : effective.phase === "closed"
                          ? "closed"
                          : "waiting"
                      }
                      label={statusLabel}
                    />
                    <StatusBadge variant={timer.status} />
                  </div>
                </div>
                <div className="absolute bottom-4 left-5 right-5">
                  <h2 className="font-display text-lg font-semibold leading-tight text-gold-200">
                    {round.title}
                  </h2>
                  <p className="font-serif text-sm italic text-purple-200">{round.subtitle}</p>
                </div>
              </div>

              <div className="relative z-10 flex flex-1 flex-col gap-5 p-5 sm:p-6">
                {/* Authoritative Timer & Duration Control */}
                <div className="rounded-2xl border border-gold-500/24 bg-charcoal-950/60 p-4">
                  <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.2em] text-purple-300">
                    <span className="flex items-center gap-1.5">
                      <Clock className="h-3 w-3 text-gold-300" />
                      <span>Remaining Time</span>
                    </span>
                    <span className="text-gold-300">
                      {effective.phase === "open"
                        ? "Auto-closes at 00:00:00"
                        : effective.phase === "closed"
                        ? "Ended"
                        : "Ready"}
                    </span>
                  </div>
                  <p className="mt-2 text-center font-display text-3xl font-semibold tracking-wider tabular-nums-gold gold-static-text">
                    {formatted}
                  </p>

                  <div className="mt-3 flex items-end gap-2">
                    <div className="flex-1">
                      <label
                        htmlFor={`round-${roundId}-duration`}
                        className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.18em] text-gold-300"
                      >
                        Timer Duration (Minutes)
                      </label>
                      <input
                        id={`round-${roundId}-duration`}
                        type="number"
                        min={1}
                        max={1440}
                        value={draftMinutes[roundId]}
                        onChange={(e) =>
                          setDraftMinutes((prev) => ({ ...prev, [roundId]: e.target.value }))
                        }
                        className="crystal-input h-9 px-3 text-sm tabular-nums-gold"
                      />
                    </div>
                  </div>
                </div>

                {/* Quick stats */}
                <div className="grid grid-cols-3 gap-2.5 text-center text-xs">
                  <div className="rounded-xl border border-gold-500/15 bg-charcoal-950/50 py-2.5">
                    <p className="font-display text-xl font-semibold text-purple-100">
                      {participants.length}
                    </p>
                    <p className="text-[10px] uppercase tracking-[0.14em] text-purple-300">
                      Teams
                    </p>
                  </div>
                  <div className="rounded-xl border border-gold-500/15 bg-charcoal-950/50 py-2.5">
                    <p className="font-display text-xl font-semibold text-gold-300">
                      {publishedQCount}/{expectedQCount}
                    </p>
                    <p className="text-[10px] uppercase tracking-[0.14em] text-purple-300">
                      Questions
                    </p>
                  </div>
                  <div className="rounded-xl border border-gold-500/15 bg-charcoal-950/50 py-2.5">
                    <p className="font-display text-xl font-semibold text-gold-200">
                      {subs.length}
                    </p>
                    <p className="text-[10px] uppercase tracking-[0.14em] text-purple-300">
                      Memes
                    </p>
                  </div>
                </div>

                {/* Primary Round Lifecycle Actions */}
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      const mins = Number(draftMinutes[roundId]);
                      const secs = !Number.isNaN(mins) && mins >= 1 ? Math.round(mins * 60) : timer.durationSeconds;
                      setConfirm({
                        title: `Start Round ${roundId}?`,
                        description: `Sets ${round.title} to OPEN for ALL registered teams (overrides shortlist restrictions), enables all published questions, and starts the official ${Math.round(
                          secs / 60
                        )}-minute server timer. The round closes automatically at zero.`,
                        confirmLabel: "Start Round",
                        action: () => {
                          setBusyRound(roundId);
                          void startRoundAsync(roundId, secs).then((res) => {
                            setBusyRound(null);
                            if (!res.ok) {
                              pushToast({
                                title: `Could not start Round ${roundId}`,
                                description: res.error,
                                tone: "alert",
                              });
                            }
                          });
                        },
                      });
                    }}
                    className="crystal-btn-gold h-10 text-[11px] uppercase tracking-[0.14em]"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>{effective.phase === "open" ? "Restart Round" : "Start Round"}</span>
                  </button>
                  <button
                    type="button"
                    disabled={isBusy || effective.phase === "closed"}
                    onClick={() =>
                      setConfirm({
                        title: `Close Round ${roundId}?`,
                        description: `Immediately stops the timer and closes new submissions for ${round.title}. All existing submitted memes are preserved.`,
                        confirmLabel: "Close Round",
                        action: () => {
                          setBusyRound(roundId);
                          void closeRoundAsync(roundId).then((res) => {
                            setBusyRound(null);
                            if (!res.ok) {
                              pushToast({
                                title: `Could not close Round ${roundId}`,
                                description: res.error,
                                tone: "alert",
                              });
                            }
                          });
                        },
                      })
                    }
                    className="crystal-btn-glass h-10 text-[11px] uppercase tracking-[0.14em]"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    <span>Close Round</span>
                  </button>
                </div>

                {/* Config & Review Controls — Set Questions strictly ABOVE Set Instructions */}
                <div className="space-y-2 border-t border-gold-500/18 pt-4">
                  <Link
                    href={`/admin/questions?round=${roundId}`}
                    className="crystal-btn-glass h-9 w-full justify-start px-3.5 text-xs text-gold-200"
                  >
                    <FileText className="h-3.5 w-3.5 text-gold-300" />
                    <span>Set Questions</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => openInstructions(roundId)}
                    className="crystal-btn-glass h-9 w-full justify-start px-3.5 text-xs"
                  >
                    <ScrollText className="h-3.5 w-3.5 text-gold-300" />
                    <span>Set Instructions</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openDeadline(roundId)}
                    className="crystal-btn-glass h-9 w-full justify-start px-3.5 text-xs"
                  >
                    <CalendarClock className="h-3.5 w-3.5 text-gold-300" />
                    <span>Reference Schedule (Optional)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfirm({
                        title: round.enabled
                          ? `Disable Round ${roundId}?`
                          : `Enable Round ${roundId}?`,
                        description: round.enabled
                          ? "Disables submissions and marks the round closed until restarted."
                          : "Restores round visibility in the Participant Portal.",
                        confirmLabel: round.enabled ? "Disable" : "Enable",
                        action: () =>
                          updateRoundConfig(
                            roundId,
                            { enabled: !round.enabled },
                            `${!round.enabled ? "Enabled" : "Disabled"} Round ${roundId}.`
                          ),
                      })
                    }
                    className="crystal-btn-glass h-9 w-full justify-start px-3.5 text-xs"
                  >
                    <Power className="h-3.5 w-3.5 text-gold-300" />
                    <span>{round.enabled ? "Disable Round" : "Enable Round"}</span>
                  </button>
                  <Link
                    href="/admin/teams"
                    className="crystal-btn-glass h-9 w-full justify-start px-3.5 text-xs"
                  >
                    <Users className="h-3.5 w-3.5 text-gold-300" />
                    <span>View Participants ({participants.length})</span>
                  </Link>
                  <Link
                    href="/admin/submissions"
                    className="crystal-btn-glass h-9 w-full justify-start px-3.5 text-xs"
                  >
                    <Images className="h-3.5 w-3.5 text-gold-300" />
                    <span>View Submissions ({subs.length})</span>
                  </Link>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <Link
                      href="/admin/shortlisting"
                      className="crystal-btn-glass h-9 text-[11px] text-gold-200"
                    >
                      <CheckSquare className="h-3.5 w-3.5" />
                      <span>Shortlist Teams</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => setRejectModalRound(roundId)}
                      className="crystal-btn-glass h-9 border-dashed text-[11px] text-purple-200"
                    >
                      <XCircle className="h-3.5 w-3.5 text-gold-300" />
                      <span>Reject Teams</span>
                    </button>
                  </div>
                </div>
              </div>
            </section>
          );
        })}
      </div>

      {/* Instructions Editor Modal */}
      <CrystalModal
        open={editInstructionsRound !== null}
        onClose={() => setEditInstructionsRound(null)}
        title={editInstructionsRound ? `Round ${editInstructionsRound} Instructions` : ""}
        subtitle="Changes appear immediately inside the Participant Portal."
      >
        <textarea
          rows={6}
          value={instructionsDraft}
          onChange={(e) => setInstructionsDraft(e.target.value)}
          className="crystal-input p-4 text-sm leading-relaxed"
        />
        <div className="mt-5 flex justify-end gap-3">
          <button
            type="button"
            onClick={() => setEditInstructionsRound(null)}
            className="crystal-btn-glass px-5 py-2.5 text-xs uppercase tracking-[0.16em]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              if (!editInstructionsRound) return;
              updateRoundConfig(
                editInstructionsRound,
                { instructions: instructionsDraft },
                `Updated instructions for Round ${editInstructionsRound}.`
              );
              setEditInstructionsRound(null);
            }}
            className="crystal-btn-gold px-5 py-2.5 text-xs uppercase tracking-[0.16em]"
          >
            Save Instructions
          </button>
        </div>
      </CrystalModal>

      {/* Optional Reference Schedule Modal (Never blocks submissions) */}
      <CrystalModal
        open={editDeadlineRound !== null}
        onClose={() => setEditDeadlineRound(null)}
        title={editDeadlineRound ? `Round ${editDeadlineRound} Reference Schedule (Optional)` : ""}
        subtitle="Informational only — submission closing is controlled strictly by the official round timer and Close Round button."
        maxWidthClass="max-w-md"
      >
        <label className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.2em] text-gold-300">
          Optional Display Timestamp
        </label>
        <input
          type="datetime-local"
          value={deadlineDraft}
          onChange={(e) => setDeadlineDraft(e.target.value)}
          className="crystal-input h-12 px-4 text-sm"
        />
        <div className="mt-5 flex justify-end gap-3">
          <button
            type="button"
            onClick={() => setEditDeadlineRound(null)}
            className="crystal-btn-glass px-5 py-2.5 text-xs uppercase tracking-[0.16em]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              if (!editDeadlineRound) return;
              updateRoundConfig(
                editDeadlineRound,
                { deadlineIso: deadlineDraft ? new Date(deadlineDraft).toISOString() : "" },
                `Updated optional schedule note for Round ${editDeadlineRound}.`
              );
              setEditDeadlineRound(null);
            }}
            className="crystal-btn-gold px-5 py-2.5 text-xs uppercase tracking-[0.16em]"
          >
            Save Schedule
          </button>
        </div>
      </CrystalModal>

      {/* Quick Reject Teams Modal */}
      <CrystalModal
        open={rejectModalRound !== null}
        onClose={() => setRejectModalRound(null)}
        title={rejectModalRound ? `Reject Teams — Round ${rejectModalRound}` : ""}
        subtitle="Select a participating team to mark as not shortlisted in this round."
      >
        {rejectModalRound && (
          <div className="space-y-2.5">
            {state.teams
              .filter((t) => t.roundProgress[rejectModalRound] !== "rejected")
              .map((team) => (
                <div
                  key={team.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-gold-500/18 bg-charcoal-950/45 px-4 py-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-purple-100">{team.name}</p>
                    <p className="text-[11px] text-purple-300">
                      {team.teamCode ?? team.id} · Status: {team.roundProgress[rejectModalRound]}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => rejectTeamInRound(team.id, rejectModalRound)}
                    className="crystal-btn-glass h-8 border-dashed px-3 text-[11px] text-gold-200"
                  >
                    Mark Rejected
                  </button>
                </div>
              ))}
          </div>
        )}
      </CrystalModal>

      <ConfirmCrystalModal
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        onConfirm={() => confirm?.action()}
        title={confirm?.title ?? ""}
        description={confirm?.description ?? ""}
        confirmLabel={confirm?.confirmLabel ?? "Confirm"}
      />
    </div>
  );
}
