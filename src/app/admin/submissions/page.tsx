"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Eye,
  FileText,
  Gavel,
  LayoutGrid,
  ListChecks,
  Search,
  Sparkles,
  Users,
  XCircle,
} from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";
import { CrystalModal } from "@/components/ui/CrystalModal";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { cn, formatDateTime } from "@/lib/utils";
import type { MemeSubmission, RoundId, SubmissionStatus } from "@/types/competition";

export default function MemeSubmissionsGalleryPage() {
  const { state, updateSubmissionStatus } = useDemoStore();
  const [viewMode, setViewMode] = useState<"gallery" | "by_question">("gallery");
  const [roundFilter, setRoundFilter] = useState<"all" | RoundId>("all");
  const [slotFilter, setSlotFilter] = useState<"all" | number>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | SubmissionStatus>("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 12;
  const [selectedSubId, setSelectedSubId] = useState<string | null>(null);
  const [teamDrawerId, setTeamDrawerId] = useState<string | null>(null);

  const publishedQuestions = useMemo(
    () =>
      state.questions
        .filter((q) => q.status === "published")
        .filter((q) => (roundFilter === "all" ? true : q.roundId === roundFilter))
        .filter((q) => (slotFilter === "all" ? true : q.slotNumber === slotFilter))
        .sort((a, b) => a.roundId - b.roundId || a.slotNumber - b.slotNumber),
    [state.questions, roundFilter, slotFilter]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.submissions.filter((sub) => {
      if (roundFilter !== "all" && sub.roundId !== roundFilter) return false;
      if (slotFilter !== "all" && sub.questionSlot !== slotFilter) return false;
      if (statusFilter !== "all" && sub.status !== statusFilter) return false;
      if (!q) return true;
      const team = state.teams.find((t) => t.id === sub.teamId);
      const qObj = sub.questionId
        ? state.questions.find((item) => item.id === sub.questionId)
        : null;
      return (
        sub.title.toLowerCase().includes(q) ||
        sub.teamId.toLowerCase().includes(q) ||
        (team?.teamCode?.toLowerCase().includes(q) ?? false) ||
        (team?.name.toLowerCase().includes(q) ?? false) ||
        (team?.college.toLowerCase().includes(q) ?? false) ||
        (qObj?.promptText.toLowerCase().includes(q) ?? false)
      );
    });
  }, [state.submissions, state.teams, state.questions, roundFilter, slotFilter, statusFilter, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedSubmissions = useMemo(
    () => filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filtered, safePage]
  );

  const activeSub: MemeSubmission | null = selectedSubId
    ? state.submissions.find((s) => s.id === selectedSubId) ?? null
    : null;
  const activeTeam = activeSub
    ? state.teams.find((t) => t.id === activeSub.teamId) ?? null
    : null;
  const activeQuestion = activeSub?.questionId
    ? state.questions.find((q) => q.id === activeSub.questionId) ?? null
    : null;
  const drawerTeam = teamDrawerId
    ? state.teams.find((t) => t.id === teamDrawerId) ?? null
    : null;

  const availableSlots =
    roundFilter === 1 ? [1, 2, 3, 4, 5] : roundFilter === 2 ? [1, 2, 3] : roundFilter === 3 ? [1, 2] : [1, 2, 3, 4, 5];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-gold-300">
            Curated Exhibition
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-[0.06em] gold-gradient-text">
            Meme Submissions Gallery
          </h1>
          <p className="mt-1 text-sm text-purple-200/85">
            Monitor meme submissions across Rounds 1, 2, and 3—overall or question by question.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex rounded-xl border border-gold-500/25 bg-charcoal-950/60 p-1">
            <button
              type="button"
              onClick={() => setViewMode("gallery")}
              className={cn(
                "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] transition-colors",
                viewMode === "gallery"
                  ? "bg-gold-500/20 text-gold-200"
                  : "text-purple-300 hover:text-purple-100"
              )}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>Gallery</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("by_question")}
              className={cn(
                "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] transition-colors",
                viewMode === "by_question"
                  ? "bg-gold-500/20 text-gold-200"
                  : "text-purple-300 hover:text-purple-100"
              )}
            >
              <ListChecks className="h-3.5 w-3.5" />
              <span>By Question</span>
            </button>
          </div>
          <span className="rounded-full border border-gold-500/30 bg-purple-900/40 px-4 py-1.5 text-xs text-gold-200">
            {filtered.length} Submissions
          </span>
        </div>
      </div>

      {/* Filters */}
      <div className="crystal-panel flex flex-col gap-3 rounded-2xl p-4 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gold-400/75" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search meme title, question text, team name, Team ID, or college..."
            className="crystal-input h-11 pl-10 pr-4 text-sm"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {(["all", 1, 2, 3] as const).map((r) => (
            <button
              key={String(r)}
              type="button"
              onClick={() => {
                setRoundFilter(r);
                setSlotFilter("all");
                setPage(1);
              }}
              className={cn(
                "rounded-xl border px-3 py-2 text-xs font-semibold uppercase tracking-[0.14em]",
                roundFilter === r
                  ? "border-gold-400/75 bg-gold-500/20 text-gold-200"
                  : "border-gold-500/18 bg-charcoal-950/45 text-purple-300 hover:border-gold-400/45"
              )}
            >
              {r === "all" ? "All Rounds" : `Round ${r}`}
            </button>
          ))}
          <select
            aria-label="Filter by question number"
            value={String(slotFilter)}
            onChange={(e) => {
              const v = e.target.value;
              setSlotFilter(v === "all" ? "all" : Number(v));
              setPage(1);
            }}
            className="crystal-input h-10 w-auto px-3 text-xs font-semibold uppercase tracking-[0.12em] text-gold-200"
          >
            <option value="all" className="bg-charcoal-900">
              All Questions
            </option>
            {availableSlots.map((n) => (
              <option key={n} value={String(n)} className="bg-charcoal-900">
                Question {n}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by submission status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as "all" | SubmissionStatus);
              setPage(1);
            }}
            className="crystal-input h-10 w-auto px-3 text-xs font-semibold uppercase tracking-[0.12em] text-gold-200"
          >
            <option value="all" className="bg-charcoal-900">
              All Status
            </option>
            <option value="pending" className="bg-charcoal-900">
              Pending
            </option>
            <option value="approved" className="bg-charcoal-900">
              Approved
            </option>
            <option value="shortlisted" className="bg-charcoal-900">
              Shortlisted
            </option>
            <option value="rejected" className="bg-charcoal-900">
              Rejected
            </option>
          </select>
        </div>
      </div>

      {/* QUESTION-BY-QUESTION MONITORING VIEW */}
      {viewMode === "by_question" ? (
        <div className="space-y-6">
          {publishedQuestions.length === 0 ? (
            <div className="crystal-panel rounded-3xl p-12 text-center">
              <FileText className="mx-auto mb-3 h-7 w-7 text-gold-400/75" />
              <p className="text-sm text-purple-200">
                No published questions match this filter yet. Publish questions in{" "}
                <Link href="/admin/questions" className="text-gold-300 underline">
                  Question Management
                </Link>
                .
              </p>
            </div>
          ) : (
            publishedQuestions.map((question) => {
              const qSubs = filtered.filter((s) => s.questionId === question.id);
              const eligibleTeams = state.teams.filter(
                (t) => t.roundProgress[question.roundId] !== "locked"
              );
              const qText = query.trim().toLowerCase();
              const visibleTeams = eligibleTeams.filter((t) => {
                const sub = qSubs.find((s) => s.teamId === t.id);
                if (statusFilter !== "all" && sub?.status !== statusFilter) return false;
                if (!qText) return true;
                return (
                  t.name.toLowerCase().includes(qText) ||
                  (t.teamCode?.toLowerCase().includes(qText) ?? false) ||
                  question.promptText.toLowerCase().includes(qText) ||
                  (sub?.title.toLowerCase().includes(qText) ?? false)
                );
              });

              return (
                <section
                  key={question.id}
                  className="crystal-panel-strong overflow-hidden rounded-[2rem]"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-gold-500/20 bg-purple-900/28 px-6 py-5">
                    <div className="max-w-3xl">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-400/50 bg-gold-500/14 px-3 py-0.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-gold-200">
                        Round {question.roundId} · Question {question.slotNumber}
                      </span>
                      <h2 className="mt-2 font-serif text-xl font-semibold text-purple-100">
                        {question.promptText}
                      </h2>
                    </div>
                    <div className="rounded-xl border border-gold-500/28 bg-charcoal-950/60 px-4 py-2 text-center text-xs">
                      <p className="font-display text-lg font-semibold text-gold-300">
                        {qSubs.length} / {eligibleTeams.length}
                      </p>
                      <p className="text-[10px] uppercase tracking-[0.16em] text-purple-300">
                        Teams Submitted
                      </p>
                    </div>
                  </div>

                  {visibleTeams.length === 0 ? (
                    <p className="px-6 py-8 text-center text-xs text-purple-300">
                      No matching team records for Round {question.roundId}, Question{" "}
                      {question.slotNumber}.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[760px] text-left text-xs">
                        <thead>
                          <tr className="border-b border-gold-500/14 bg-charcoal-950/35 text-[10px] uppercase tracking-[0.18em] text-purple-300">
                            <th className="px-6 py-3.5">Team</th>
                            <th className="px-4 py-3.5">Submission Status</th>
                            <th className="px-4 py-3.5">Meme Preview</th>
                            <th className="px-4 py-3.5">Submitted At</th>
                            <th className="px-6 py-3.5 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {visibleTeams.map((team) => {
                            const sub = state.submissions.find(
                              (s) => s.teamId === team.id && s.questionId === question.id
                            );
                            return (
                              <tr
                                key={`${question.id}-${team.id}`}
                                className="border-b border-gold-500/10 last:border-0 hover:bg-purple-800/20"
                              >
                                <td className="px-6 py-3.5">
                                  <p className="font-semibold text-gold-200">{team.name}</p>
                                  <p className="text-[11px] text-purple-300">
                                    {team.teamCode ?? team.id} · {team.college}
                                  </p>
                                </td>
                                <td className="px-4 py-3.5">
                                  {sub ? (
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <StatusBadge variant="submitted" label="Submitted" />
                                      <StatusBadge variant={sub.status} />
                                    </div>
                                  ) : (
                                    <StatusBadge variant="waiting" label="Not Submitted" />
                                  )}
                                </td>
                                <td className="px-4 py-3.5">
                                  {sub ? (
                                    <button
                                      type="button"
                                      onClick={() => setSelectedSubId(sub.id)}
                                      className="flex items-center gap-3 text-left group"
                                    >
                                      {sub.imageUrl ? (
                                        <img
                                          src={sub.imageUrl}
                                          alt={sub.title}
                                          loading="lazy"
                                          decoding="async"
                                          className="h-12 w-16 rounded-lg border border-gold-500/35 object-cover transition-transform group-hover:scale-105"
                                        />
                                      ) : (
                                        <span className="flex h-12 w-16 items-center justify-center rounded-lg border border-gold-500/25 bg-charcoal-950 text-[10px] text-purple-300">
                                          No preview
                                        </span>
                                      )}
                                      <span className="max-w-[180px] truncate font-medium text-purple-100 group-hover:text-gold-200">
                                        {sub.title}
                                      </span>
                                    </button>
                                  ) : (
                                    <span className="text-purple-400">—</span>
                                  )}
                                </td>
                                <td className="px-4 py-3.5 text-purple-200">
                                  {sub ? formatDateTime(sub.submittedAt) : "—"}
                                </td>
                                <td className="px-6 py-3.5 text-right">
                                  {sub ? (
                                    <button
                                      type="button"
                                      onClick={() => setSelectedSubId(sub.id)}
                                      className="crystal-btn-glass h-8 rounded-lg px-3 text-[11px]"
                                    >
                                      <Eye className="h-3.5 w-3.5" />
                                      <span>Inspect</span>
                                    </button>
                                  ) : (
                                    <span className="text-[11px] text-purple-400">Pending</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              );
            })
          )}
        </div>
      ) : (
        <>
          {/* Gallery Grid */}
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {pagedSubmissions.map((sub) => {
              const team = state.teams.find((t) => t.id === sub.teamId);
              const score = state.scores[sub.id];
              const qObj = sub.questionId
                ? state.questions.find((item) => item.id === sub.questionId)
                : null;
              return (
                <article
                  key={sub.id}
                  onClick={() => setSelectedSubId(sub.id)}
                  className="crystal-panel crystal-refract group cursor-pointer overflow-hidden rounded-3xl transition-all duration-300 hover:-translate-y-1 hover:border-gold-400/60"
                >
                  <div className="relative aspect-[4/3] overflow-hidden border-b border-gold-500/18 bg-charcoal-950">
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
                    <div className="absolute left-3 right-3 top-3 flex items-center justify-between gap-2">
                      <span className="rounded-full border border-gold-400/50 bg-charcoal-950/80 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-gold-200 backdrop-blur-md">
                        R{sub.roundId}
                        {sub.questionSlot ? ` · Q${sub.questionSlot}` : ""}
                      </span>
                      <StatusBadge variant={sub.status} />
                    </div>
                    {score && (
                      <div className="absolute bottom-3 right-3 rounded-full border border-gold-400/65 bg-charcoal-950/85 px-3 py-1 text-xs font-semibold text-gold-200 backdrop-blur-md">
                        {score.total}/100
                      </div>
                    )}
                  </div>

                  <div className="relative z-10 p-5">
                    <h2 className="truncate font-serif text-xl font-semibold text-gold-200">
                      {sub.title}
                    </h2>
                    {qObj && (
                      <p className="mt-1 truncate text-[11px] italic text-purple-200/90">
                        Q{qObj.slotNumber}: {qObj.promptText}
                      </p>
                    )}
                    <div className="mt-2 space-y-1 text-xs text-purple-200">
                      <p className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-purple-100">
                          {team?.name ?? sub.teamId}
                        </span>
                        <span className="text-[11px] text-gold-300">
                          {team?.teamCode ?? sub.teamId}
                        </span>
                      </p>
                      <p className="truncate text-purple-300">{team?.college ?? "—"}</p>
                      <p className="pt-1 text-[10px] uppercase tracking-[0.14em] text-purple-300/80">
                        {formatDateTime(sub.submittedAt)}
                      </p>
                    </div>

                    <div
                      className="mt-4 flex items-center gap-2 border-t border-gold-500/14 pt-3.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedSubId(sub.id)}
                        className="crystal-btn-glass h-8 flex-1 rounded-lg text-[11px]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Preview</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => updateSubmissionStatus(sub.id, "shortlisted")}
                        className="crystal-btn-gold h-8 flex-1 rounded-lg text-[11px]"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>Shortlist</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-gold-500/20 bg-charcoal-950/50 px-5 py-3 text-xs">
              <span className="text-purple-300">
                Page {safePage} of {totalPages} ({filtered.length} total submissions)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="crystal-btn-glass h-8 rounded-lg px-3 text-[11px]"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="crystal-btn-glass h-8 rounded-lg px-3 text-[11px]"
                >
                  Next
                </button>
              </div>
            </div>
          )}

          {filtered.length === 0 && (
            <div className="crystal-panel rounded-3xl p-14 text-center text-sm text-purple-300">
              No submissions match the selected filters.
            </div>
          )}
        </>
      )}

      {/* Large Crystal Preview Modal */}
      <CrystalModal
        open={Boolean(activeSub)}
        onClose={() => setSelectedSubId(null)}
        title={activeSub?.title}
        subtitle={
          activeSub
            ? `Round ${activeSub.roundId}${activeSub.questionSlot ? ` · Question ${activeSub.questionSlot}` : ""} · ${activeTeam?.name ?? activeSub.teamId} (${activeTeam?.teamCode ?? activeSub.teamId})`
            : undefined
        }
        maxWidthClass="max-w-4xl"
      >
        {activeSub && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="overflow-hidden rounded-2xl border border-gold-500/35 bg-charcoal-950 lg:col-span-7">
              {activeSub.imageUrl ? (
                <img
                  src={activeSub.imageUrl}
                  alt={activeSub.title}
                  className="max-h-[460px] w-full object-contain"
                />
              ) : (
                <div className="flex h-64 items-center justify-center text-xs text-purple-300">
                  Preview unavailable
                </div>
              )}
            </div>
            <div className="flex flex-col justify-between gap-5 lg:col-span-5">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge variant={activeSub.status} />
                  {state.scores[activeSub.id] && (
                    <span className="rounded-full border border-gold-400/60 bg-gold-500/18 px-3 py-1 text-xs font-semibold text-gold-200">
                      Score: {state.scores[activeSub.id].total}/100
                    </span>
                  )}
                </div>
                {activeQuestion && (
                  <div className="rounded-xl border border-gold-500/24 bg-purple-900/30 p-3.5 text-xs">
                    <p className="font-semibold uppercase tracking-[0.16em] text-gold-300">
                      Question {activeQuestion.slotNumber}
                    </p>
                    <p className="mt-1 text-purple-100">{activeQuestion.promptText}</p>
                  </div>
                )}
                {activeSub.caption && (
                  <p className="rounded-xl border border-gold-500/18 bg-charcoal-950/45 p-3.5 text-sm italic text-purple-200">
                    “{activeSub.caption}”
                  </p>
                )}
                <div className="space-y-1.5 text-xs text-purple-200">
                  <p>
                    <span className="text-purple-300">College:</span> {activeTeam?.college ?? "—"}
                  </p>
                  <p>
                    <span className="text-purple-300">Submitted:</span>{" "}
                    {formatDateTime(activeSub.submittedAt)}
                  </p>
                  <p>
                    <span className="text-purple-300">File:</span> {activeSub.fileName} (
                    {activeSub.fileSizeKb} KB)
                  </p>
                </div>
              </div>

              <div className="space-y-2.5 border-t border-gold-500/18 pt-4">
                <button
                  type="button"
                  onClick={() => updateSubmissionStatus(activeSub.id, "shortlisted")}
                  className="crystal-btn-gold h-10 w-full text-xs uppercase tracking-[0.16em]"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Shortlist &amp; Unlock Next</span>
                </button>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => updateSubmissionStatus(activeSub.id, "approved")}
                    className="crystal-btn-glass h-9 text-xs"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-gold-300" />
                    <span>Approve</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => updateSubmissionStatus(activeSub.id, "rejected")}
                    className="crystal-btn-glass h-9 border-dashed text-xs"
                  >
                    <XCircle className="h-3.5 w-3.5 text-gold-300" />
                    <span>Reject</span>
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setTeamDrawerId(activeSub.teamId)}
                    className="crystal-btn-glass h-9 text-xs"
                  >
                    <Users className="h-3.5 w-3.5 text-gold-300" />
                    <span>View Team</span>
                  </button>
                  <Link
                    href={`/admin/judging?sub=${activeSub.id}`}
                    className="crystal-btn-glass h-9 text-xs text-gold-200"
                  >
                    <Gavel className="h-3.5 w-3.5" />
                    <span>Score Meme</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}
      </CrystalModal>

      {/* Secondary Team Drawer */}
      <CrystalModal
        open={Boolean(drawerTeam)}
        onClose={() => setTeamDrawerId(null)}
        title={drawerTeam?.name}
        subtitle={
          drawerTeam ? `${drawerTeam.teamCode ?? drawerTeam.id} · ${drawerTeam.college}` : undefined
        }
        variant="drawer"
      >
        {drawerTeam && (
          <div className="space-y-4 text-sm text-purple-200">
            <p>
              <strong className="text-gold-300">Leader:</strong> {drawerTeam.leaderName}
            </p>
            <p>
              <strong className="text-gold-300">Member 2:</strong> {drawerTeam.member2Name}
            </p>
            <p>
              <strong className="text-gold-300">Member 3:</strong> {drawerTeam.member3Name}
            </p>
            <p>
              <strong className="text-gold-300">Email:</strong> {drawerTeam.email}
            </p>
          </div>
        )}
      </CrystalModal>
    </div>
  );
}
