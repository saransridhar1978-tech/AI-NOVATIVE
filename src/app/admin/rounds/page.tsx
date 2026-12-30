"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  CalendarClock,
  CheckSquare,
  FileText,
  Images,
  Lock,
  Play,
  Power,
  RotateCcw,
  ScrollText,
  Users,
  XCircle,
} from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";
import { ConfirmCrystalModal, CrystalModal } from "@/components/ui/CrystalModal";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { RoundId } from "@/types/competition";

type PendingConfirm = {
  title: string;
  description: string;
  confirmLabel: string;
  action: () => void;
} | null;

export default function RoundManagementPage() {
  const { state, updateRoundConfig, rejectTeamInRound } = useDemoStore();
  const [confirm, setConfirm] = useState<PendingConfirm>(null);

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
          Independently open, close, instruct, schedule, and review all three competition rounds.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {([1, 2, 3] as RoundId[]).map((roundId) => {
          const round = state.rounds[roundId];
          const participants = state.teams.filter((t) => t.roundProgress[roundId] !== "locked");
          const subs = state.submissions.filter((s) => s.roundId === roundId);
          const shortlisted = state.teams.filter(
            (t) =>
              t.roundProgress[roundId] === "shortlisted" ||
              t.roundProgress[roundId] === "finalist" ||
              t.roundProgress[roundId] === "winner"
          );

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
                <div className="absolute left-5 right-5 top-4 flex items-center justify-between">
                  <span className="font-display text-[11px] font-semibold uppercase tracking-[0.24em] text-gold-300">
                    {round.code}
                  </span>
                  <div className="flex gap-1.5">
                    <StatusBadge variant={round.status} />
                    {!round.enabled && <StatusBadge variant="disabled" />}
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
                      {subs.length}
                    </p>
                    <p className="text-[10px] uppercase tracking-[0.14em] text-purple-300">
                      Memes
                    </p>
                  </div>
                  <div className="rounded-xl border border-gold-500/15 bg-charcoal-950/50 py-2.5">
                    <p className="font-display text-xl font-semibold text-gold-200">
                      {shortlisted.length}
                    </p>
                    <p className="text-[10px] uppercase tracking-[0.14em] text-purple-300">
                      Advanced
                    </p>
                  </div>
                </div>

                {/* Primary Lifecycle Actions */}
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      setConfirm({
                        title: `Open Round ${roundId}?`,
                        description: `Opening ${round.title} enables eligible teams to upload their meme entries.`,
                        confirmLabel: "Open Round",
                        action: () =>
                          updateRoundConfig(
                            roundId,
                            { status: "open", enabled: true },
                            `Opened Round ${roundId} for participant submissions.`
                          ),
                      })
                    }
                    className="crystal-btn-gold h-10 text-[11px] uppercase tracking-[0.14em]"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>Open Round</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfirm({
                        title: `Close Round ${roundId}?`,
                        description: `Closing ${round.title} temporarily blocks new submissions until reopened.`,
                        confirmLabel: "Close Round",
                        action: () =>
                          updateRoundConfig(
                            roundId,
                            { status: "closed" },
                            `Closed Round ${roundId} submissions.`
                          ),
                      })
                    }
                    className="crystal-btn-glass h-10 text-[11px] uppercase tracking-[0.14em]"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    <span>Close Round</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfirm({
                        title: round.enabled ? `Disable Round ${roundId}?` : `Enable Round ${roundId}?`,
                        description: round.enabled
                          ? "Participants will see this round as disabled until restored."
                          : "Re-enables visibility and entry access for eligible teams.",
                        confirmLabel: round.enabled ? "Disable" : "Enable",
                        action: () =>
                          updateRoundConfig(
                            roundId,
                            { enabled: !round.enabled },
                            `${!round.enabled ? "Enabled" : "Disabled"} Round ${roundId}.`
                          ),
                      })
                    }
                    className="crystal-btn-glass h-10 text-[11px] uppercase tracking-[0.14em]"
                  >
                    <Power className="h-3.5 w-3.5" />
                    <span>{round.enabled ? "Disable" : "Enable"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfirm({
                        title: `Reopen Round ${roundId}?`,
                        description: `Reopens ${round.title} and sets status back to Open for eligible teams.`,
                        confirmLabel: "Reopen Round",
                        action: () =>
                          updateRoundConfig(
                            roundId,
                            { status: "open", enabled: true },
                            `Reopened Round ${roundId}.`
                          ),
                      })
                    }
                    className="crystal-btn-glass h-10 text-[11px] uppercase tracking-[0.14em]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Reopen</span>
                  </button>
                </div>

                {/* Config & Review Controls */}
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
                    <span>Set Deadline</span>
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
        subtitle="Changes appear immediately inside the Participant Submission Studio."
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

      {/* Deadline Editor Modal */}
      <CrystalModal
        open={editDeadlineRound !== null}
        onClose={() => setEditDeadlineRound(null)}
        title={editDeadlineRound ? `Round ${editDeadlineRound} Deadline` : ""}
        maxWidthClass="max-w-md"
      >
        <label className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.2em] text-gold-300">
          Target Submission Timestamp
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
              if (!editDeadlineRound || !deadlineDraft) return;
              updateRoundConfig(
                editDeadlineRound,
                { deadlineIso: new Date(deadlineDraft).toISOString() },
                `Updated deadline for Round ${editDeadlineRound}.`
              );
              setEditDeadlineRound(null);
            }}
            className="crystal-btn-gold px-5 py-2.5 text-xs uppercase tracking-[0.16em]"
          >
            Save Deadline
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
              .filter(
                (t) =>
                  t.roundProgress[rejectModalRound] !== "locked" &&
                  t.roundProgress[rejectModalRound] !== "rejected"
              )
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
