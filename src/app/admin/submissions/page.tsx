"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Eye,
  Gavel,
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
  const [roundFilter, setRoundFilter] = useState<"all" | RoundId>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | SubmissionStatus>("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 12;
  const [selectedSubId, setSelectedSubId] = useState<string | null>(null);
  const [teamDrawerId, setTeamDrawerId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.submissions.filter((sub) => {
      if (roundFilter !== "all" && sub.roundId !== roundFilter) return false;
      if (statusFilter !== "all" && sub.status !== statusFilter) return false;
      if (!q) return true;
      const team = state.teams.find((t) => t.id === sub.teamId);
      return (
        sub.title.toLowerCase().includes(q) ||
        sub.teamId.toLowerCase().includes(q) ||
        (team?.teamCode?.toLowerCase().includes(q) ?? false) ||
        (team?.name.toLowerCase().includes(q) ?? false) ||
        (team?.college.toLowerCase().includes(q) ?? false)
      );
    });
  }, [state.submissions, state.teams, roundFilter, statusFilter, query]);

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
  const drawerTeam = teamDrawerId
    ? state.teams.find((t) => t.id === teamDrawerId) ?? null
    : null;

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
            Inspect every submitted meme across Rounds 1, 2, and 3 and take curation actions.
          </p>
        </div>
        <span className="rounded-full border border-gold-500/30 bg-purple-900/40 px-4 py-1.5 text-xs text-gold-200">
          {filtered.length} Submissions Shown
        </span>
      </div>

      {/* Filters */}
      <div className="crystal-panel flex flex-col gap-3 rounded-2xl p-4 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gold-400/75" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search meme title, team name, Team ID, or college..."
            className="crystal-input h-11 pl-10 pr-4 text-sm"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {(["all", 1, 2, 3] as const).map((r) => (
            <button
              key={String(r)}
              type="button"
              onClick={() => setRoundFilter(r)}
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
            aria-label="Filter by submission status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "all" | SubmissionStatus)}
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

      {/* Gallery Grid */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
        {pagedSubmissions.map((sub) => {
          const team = state.teams.find((t) => t.id === sub.teamId);
          const score = state.scores[sub.id];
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
                    Round {sub.roundId}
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
                <div className="mt-2 space-y-1 text-xs text-purple-200">
                  <p className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-purple-100">
                      {team?.name ?? sub.teamId}
                    </span>
                    <span className="text-[11px] text-gold-300">{team?.teamCode ?? sub.teamId}</span>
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

      {/* Large Crystal Preview Modal */}
      <CrystalModal
        open={Boolean(activeSub)}
        onClose={() => setSelectedSubId(null)}
        title={activeSub?.title}
        subtitle={
          activeSub
            ? `Round ${activeSub.roundId} · ${activeTeam?.name ?? activeSub.teamId} (${activeTeam?.teamCode ?? activeSub.teamId})`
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
        subtitle={drawerTeam ? `${drawerTeam.teamCode ?? drawerTeam.id} · ${drawerTeam.college}` : undefined}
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
