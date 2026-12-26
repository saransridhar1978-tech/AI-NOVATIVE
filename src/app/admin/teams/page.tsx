"use client";

import React, { useMemo, useState } from "react";
import { Building2, Eye, Mail, Search, ShieldOff, Sparkles, Users } from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";
import { CrystalModal } from "@/components/ui/CrystalModal";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { cn, formatDateTime, formatRelativeTime } from "@/lib/utils";
import type { RoundId, Team } from "@/types/competition";

export default function TeamManagementPage() {
  const { state, toggleTeamParticipation } = useDemoStore();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "disabled" | "online">("all");
  const [roundFilter, setRoundFilter] = useState<"all" | "1" | "2" | "3">("all");
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 15;
  const [selectedTeam, setSelectedTeam] = useState<Team | null>(null);

  const filteredTeams = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.teams.filter((t) => {
      if (statusFilter === "active" && t.registrationStatus !== "active") return false;
      if (statusFilter === "disabled" && t.registrationStatus !== "disabled") return false;
      if (statusFilter === "online" && t.loginStatus !== "online") return false;
      if (roundFilter !== "all") {
        const rid = Number(roundFilter) as RoundId;
        if (t.roundProgress[rid] === "locked") return false;
      }
      if (!q) return true;
      return (
        t.id.toLowerCase().includes(q) ||
        t.name.toLowerCase().includes(q) ||
        t.college.toLowerCase().includes(q) ||
        t.leaderName.toLowerCase().includes(q) ||
        t.member2Name.toLowerCase().includes(q) ||
        t.member3Name.toLowerCase().includes(q)
      );
    });
  }, [state.teams, query, statusFilter, roundFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredTeams.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedTeams = useMemo(
    () => filteredTeams.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredTeams, safePage]
  );

  const activeDetail = selectedTeam
    ? state.teams.find((t) => t.id === selectedTeam.id) ?? selectedTeam
    : null;

  const teamHistory = useMemo(() => {
    if (!activeDetail) return [];
    return state.activities.filter((a) => a.teamId === activeDetail.id);
  }, [state.activities, activeDetail]);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-gold-300">
            Registry
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-[0.06em] gold-gradient-text">
            Team Management
          </h1>
          <p className="mt-1 text-sm text-purple-200/85">
            Inspect every three-member squad, round eligibility, and live portal participation.
          </p>
        </div>
        <span className="rounded-full border border-gold-500/30 bg-purple-900/40 px-4 py-1.5 text-xs text-gold-200">
          Showing {filteredTeams.length} of {state.teams.length} teams
        </span>
      </div>

      {/* Filters Bar */}
      <div className="crystal-panel flex flex-col gap-3 rounded-2xl p-4 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gold-400/75" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by Team ID, Team Name, member, or college..."
            className="crystal-input h-11 pl-10 pr-4 text-sm"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {(["all", "active", "online", "disabled"] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={cn(
                "rounded-xl border px-3.5 py-2 text-xs font-semibold uppercase tracking-[0.14em] transition-colors",
                statusFilter === st
                  ? "border-gold-400/75 bg-gold-500/20 text-gold-200"
                  : "border-gold-500/18 bg-charcoal-950/45 text-purple-300 hover:border-gold-500/45"
              )}
            >
              {st}
            </button>
          ))}
          <select
            aria-label="Filter by round access"
            value={roundFilter}
            onChange={(e) => setRoundFilter(e.target.value as "all" | "1" | "2" | "3")}
            className="crystal-input h-10 w-auto px-3 text-xs font-semibold uppercase tracking-[0.12em] text-gold-200"
          >
            <option value="all" className="bg-charcoal-900">
              All Rounds
            </option>
            <option value="1" className="bg-charcoal-900">
              Round 1 Access
            </option>
            <option value="2" className="bg-charcoal-900">
              Round 2 Access
            </option>
            <option value="3" className="bg-charcoal-900">
              Round 3 Finalists
            </option>
          </select>
        </div>
        {totalPages > 1 && (
          <div className="flex items-center justify-between gap-3 border-t border-gold-500/18 px-5 py-3 text-xs">
            <span className="text-purple-300">
              Page {safePage} of {totalPages} ({filteredTeams.length} teams)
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
      </div>

      {/* Responsive Table */}
      <div className="crystal-panel overflow-hidden rounded-3xl">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-left text-xs">
            <thead>
              <tr className="border-b border-gold-500/20 bg-purple-900/30 text-[10px] font-semibold uppercase tracking-[0.18em] text-gold-300">
                <th className="px-5 py-4">Team</th>
                <th className="px-4 py-4">Leader</th>
                <th className="px-4 py-4">Member 2</th>
                <th className="px-4 py-4">Member 3</th>
                <th className="px-4 py-4">College</th>
                <th className="px-4 py-4">Status</th>
                <th className="px-4 py-4">Round Progress</th>
                <th className="px-5 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {pagedTeams.map((team) => (
                <tr
                  key={team.id}
                  onClick={() => setSelectedTeam(team)}
                  className="cursor-pointer border-b border-gold-500/10 transition-colors last:border-0 hover:bg-purple-800/25"
                >
                  <td className="px-5 py-4">
                    <p className="font-display text-sm font-semibold text-gold-200">{team.name}</p>
                    <p className="mt-0.5 text-[11px] tracking-wider text-purple-300">{team.id}</p>
                  </td>
                  <td className="px-4 py-4 text-purple-100">{team.leaderName}</td>
                  <td className="px-4 py-4 text-purple-200">{team.member2Name}</td>
                  <td className="px-4 py-4 text-purple-200">{team.member3Name}</td>
                  <td className="max-w-[180px] truncate px-4 py-4 text-purple-200">
                    {team.college}
                  </td>
                  <td className="px-4 py-4">
                    <div className="flex flex-col items-start gap-1.5">
                      <StatusBadge variant={team.registrationStatus} />
                      <StatusBadge variant={team.loginStatus} />
                    </div>
                  </td>
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-1.5">
                      {([1, 2, 3] as RoundId[]).map((r) => (
                        <span
                          key={r}
                          title={`Round ${r}: ${team.roundProgress[r]}`}
                          className={cn(
                            "rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase",
                            team.roundProgress[r] === "locked"
                              ? "border-purple-500/25 bg-charcoal-950/60 text-purple-400"
                              : team.roundProgress[r] === "rejected"
                              ? "border-dashed border-gold-600/50 bg-purple-900/45 text-gold-300/75"
                              : team.roundProgress[r] === "shortlisted" ||
                                team.roundProgress[r] === "winner" ||
                                team.roundProgress[r] === "finalist"
                              ? "border-gold-400/70 bg-gold-500/20 text-gold-200"
                              : "border-purple-300/40 bg-purple-700/30 text-purple-100"
                          )}
                        >
                          R{r}: {team.roundProgress[r].slice(0, 4)}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td
                    className="px-5 py-4 text-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedTeam(team)}
                        className="crystal-btn-glass h-8 rounded-lg px-2.5 text-[11px]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>View</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          toggleTeamParticipation(team.id, team.registrationStatus !== "active")
                        }
                        className={cn(
                          "h-8 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors",
                          team.registrationStatus === "active"
                            ? "border-dashed border-gold-600/55 bg-purple-900/45 text-gold-200 hover:bg-purple-800/60"
                            : "border-gold-400/70 bg-gold-500/20 text-gold-200 hover:bg-gold-500/30"
                        )}
                      >
                        {team.registrationStatus === "active" ? "Disable" : "Enable"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredTeams.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-sm text-purple-300">
                    No teams match the current search or filter criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && (
          <div className="flex items-center justify-between gap-3 border-t border-gold-500/18 px-5 py-3 text-xs">
            <span className="text-purple-300">
              Page {safePage} of {totalPages} ({filteredTeams.length} teams)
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
      </div>

      {/* Crystal-Glass Team Profile Slide-Over Panel */}
      <CrystalModal
        open={Boolean(activeDetail)}
        onClose={() => setSelectedTeam(null)}
        title={activeDetail?.name}
        subtitle={activeDetail ? `${activeDetail.id} · ${activeDetail.college}` : undefined}
        variant="drawer"
      >
        {activeDetail && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                <StatusBadge variant={activeDetail.registrationStatus} />
                <StatusBadge variant={activeDetail.loginStatus} />
              </div>
              <button
                type="button"
                onClick={() =>
                  toggleTeamParticipation(
                    activeDetail.id,
                    activeDetail.registrationStatus !== "active"
                  )
                }
                className={
                  activeDetail.registrationStatus === "active"
                    ? "crystal-btn-glass h-9 px-3.5 text-xs"
                    : "crystal-btn-gold h-9 px-3.5 text-xs"
                }
              >
                {activeDetail.registrationStatus === "active" ? (
                  <>
                    <ShieldOff className="h-3.5 w-3.5" />
                    <span>Disable Participation</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Enable Participation</span>
                  </>
                )}
              </button>
            </div>

            <div className="crystal-panel rounded-2xl p-4 text-xs">
              <p className="mb-3 flex items-center gap-2 font-display text-[11px] font-semibold uppercase tracking-[0.22em] text-gold-300">
                <Users className="h-3.5 w-3.5" />
                <span>Three-Member Roster</span>
              </p>
              <div className="space-y-2.5">
                <div className="flex justify-between border-b border-gold-500/12 pb-2">
                  <span className="text-purple-100">{activeDetail.leaderName}</span>
                  <span className="text-gold-300">Team Leader</span>
                </div>
                <div className="flex justify-between border-b border-gold-500/12 pb-2">
                  <span className="text-purple-200">{activeDetail.member2Name}</span>
                  <span className="text-purple-300">Member 2</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-purple-200">{activeDetail.member3Name}</span>
                  <span className="text-purple-300">Member 3</span>
                </div>
              </div>
            </div>

            <div className="crystal-panel space-y-2 rounded-2xl p-4 text-xs">
              <p className="flex items-center gap-2 text-purple-200">
                <Building2 className="h-3.5 w-3.5 text-gold-400" />
                <span>{activeDetail.college}</span>
              </p>
              <p className="flex items-center gap-2 text-purple-200">
                <Mail className="h-3.5 w-3.5 text-gold-400" />
                <span>{activeDetail.email}</span>
              </p>
              <p className="text-purple-300">
                Registered: {formatDateTime(activeDetail.registeredAt)} · Last Active:{" "}
                {formatRelativeTime(activeDetail.lastActiveAt)}
              </p>
            </div>

            <div className="crystal-panel rounded-2xl p-4">
              <p className="mb-3 font-display text-[11px] font-semibold uppercase tracking-[0.22em] text-gold-300">
                Participation History
              </p>
              {teamHistory.length === 0 ? (
                <p className="text-xs text-purple-300">No recorded events for this team yet.</p>
              ) : (
                <div className="space-y-3">
                  {teamHistory.map((item) => (
                    <div key={item.id} className="border-l-2 border-gold-500/40 pl-3 text-xs">
                      <p className="text-purple-100">{item.message}</p>
                      <p className="mt-0.5 text-[10px] uppercase tracking-[0.14em] text-purple-300">
                        {formatRelativeTime(item.timestamp)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </CrystalModal>
    </div>
  );
}
