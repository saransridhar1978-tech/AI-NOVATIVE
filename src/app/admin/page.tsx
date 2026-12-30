"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Gavel,
  Images,
  Sparkles,
  Trophy,
  UserCheck,
  Users,
} from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";
import { AnimatedCounter } from "@/components/ui/AnimatedCounter";
import { CrystalTiltCard } from "@/components/ui/CrystalTiltCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatRelativeTime } from "@/lib/utils";
import type { RoundId } from "@/types/competition";

export default function AdminOverviewPage() {
  const { state, hydrated } = useDemoStore();

  const metrics = useMemo(() => {
    const totalTeams = state.teams.length;
    const onlineTeams = state.teams.filter((t) => t.loginStatus === "online").length;
    const r1Participants = state.teams.filter((t) => t.roundProgress[1] !== "locked").length;
    const r2Participants = state.teams.filter((t) => t.roundProgress[2] !== "locked").length;
    const r3Participants = state.teams.filter((t) => t.roundProgress[3] !== "locked").length;
    const totalSubs = state.submissions.length;
    const pendingJudgements = state.submissions.filter((s) => !state.scores[s.id]).length;
    const shortlistedTeams = state.teams.filter(
      (t) =>
        t.roundProgress[1] === "shortlisted" ||
        t.roundProgress[2] === "shortlisted" ||
        t.roundProgress[3] === "finalist" ||
        t.roundProgress[3] === "winner"
    ).length;

    return [
      { label: "Total Registered Teams", value: totalTeams, icon: Users, href: "/admin/teams" },
      { label: "Total Logged-in Teams", value: onlineTeams, icon: UserCheck, href: "/admin/teams" },
      { label: "Round 1 Participants", value: r1Participants, icon: Sparkles, href: "/admin/rounds" },
      { label: "Round 2 Participants", value: r2Participants, icon: Sparkles, href: "/admin/rounds" },
      { label: "Round 3 Participants", value: r3Participants, icon: Trophy, href: "/admin/rounds" },
      { label: "Total Meme Submissions", value: totalSubs, icon: Images, href: "/admin/submissions" },
      { label: "Pending Judgements", value: pendingJudgements, icon: Gavel, href: "/admin/judging" },
      { label: "Shortlisted Teams", value: shortlistedTeams, icon: CheckCircle2, href: "/admin/shortlisting" },
    ];
  }, [state.teams, state.submissions, state.scores]);

  if (!hydrated) return null;

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-gold-300">
            Command Atelier
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-[0.06em] gold-gradient-text">
            Dashboard Overview
          </h1>
          <p className="mt-1 text-sm text-purple-200/85">
            Live event telemetry across all three meme challenge rounds.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link href="/admin/timers" className="crystal-btn-glass px-4 py-2 text-xs uppercase tracking-[0.16em]">
            <Clock className="h-3.5 w-3.5 text-gold-300" />
            <span>Timers</span>
          </Link>
          <Link href="/admin/judging" className="crystal-btn-gold px-4 py-2 text-xs uppercase tracking-[0.16em]">
            <Gavel className="h-3.5 w-3.5" />
            <span>Open Judging</span>
          </Link>
        </div>
      </div>

      {/* 8 Crystal Statistic Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((item) => {
          const Icon = item.icon;
          return (
            <Link key={item.label} href={item.href}>
              <CrystalTiltCard
                intensity={6}
                disabled={state.settings.reducedMotion}
                className="h-full rounded-2xl"
              >
                <div className="crystal-panel crystal-refract group flex h-full flex-col justify-between rounded-2xl p-5 transition-colors hover:border-gold-400/55">
                  <div className="relative z-10 flex items-start justify-between gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-gold-500/35 bg-purple-900/55 text-gold-300 shadow-[0_0_20px_-8px_rgba(243,191,76,0.5)]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-purple-300 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-gold-300" />
                  </div>
                  <div className="relative z-10 mt-5">
                    <p className="font-display text-4xl font-semibold tabular-nums-gold gold-static-text">
                      <AnimatedCounter value={item.value} />
                    </p>
                    <p className="mt-1.5 text-xs font-medium text-purple-200">{item.label}</p>
                  </div>
                </div>
              </CrystalTiltCard>
            </Link>
          );
        })}
      </section>

      {/* Competition Progress & Round Statistics + Recent Activity */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="crystal-panel rounded-3xl p-6 xl:col-span-7">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-semibold tracking-[0.08em] text-gold-200">
                Round Statistics &amp; Progress
              </h2>
              <p className="text-xs text-purple-300">Participation and submission density per stage</p>
            </div>
            <Link
              href="/admin/rounds"
              className="text-xs font-medium text-gold-300 hover:text-gold-200"
            >
              Manage Rounds →
            </Link>
          </div>

          <div className="space-y-5">
            {([1, 2, 3] as RoundId[]).map((rId) => {
              const round = state.rounds[rId];
              const eligible = state.teams.filter((t) => t.roundProgress[rId] !== "locked").length;
              const subs = state.submissions.filter((s) => s.roundId === rId).length;
              const scored = state.submissions.filter(
                (s) => s.roundId === rId && state.scores[s.id]
              ).length;
              const pct = eligible > 0 ? Math.min(100, Math.round((subs / eligible) * 100)) : 0;

              return (
                <div
                  key={rId}
                  className="rounded-2xl border border-gold-500/18 bg-charcoal-950/45 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-display text-sm font-semibold text-gold-200">
                        {round.title}
                      </p>
                      <p className="text-[11px] text-purple-300">{round.subtitle}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge variant={state.timers[rId].status} />
                      <StatusBadge variant={round.enabled ? round.status : "disabled"} />
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-3 text-center text-xs">
                    <div className="rounded-xl bg-purple-900/30 py-2">
                      <p className="font-display text-lg font-semibold text-purple-100">
                        {eligible}
                      </p>
                      <p className="text-[10px] uppercase tracking-[0.14em] text-purple-300">
                        Eligible
                      </p>
                    </div>
                    <div className="rounded-xl bg-purple-900/30 py-2">
                      <p className="font-display text-lg font-semibold text-gold-300">{subs}</p>
                      <p className="text-[10px] uppercase tracking-[0.14em] text-purple-300">
                        Submissions
                      </p>
                    </div>
                    <div className="rounded-xl bg-purple-900/30 py-2">
                      <p className="font-display text-lg font-semibold text-gold-200">{scored}</p>
                      <p className="text-[10px] uppercase tracking-[0.14em] text-purple-300">
                        Scored
                      </p>
                    </div>
                  </div>

                  <div className="mt-4">
                    <div className="mb-1 flex justify-between text-[11px] text-purple-300">
                      <span>Submission completion</span>
                      <span className="text-gold-300">{pct}%</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-charcoal-950/80">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-purple-500 via-gold-500 to-gold-200 transition-all duration-700"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Recent Activity Feed */}
        <div className="crystal-panel flex flex-col rounded-3xl p-6 xl:col-span-5">
          <div className="mb-5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-gold-300" />
              <h2 className="font-display text-lg font-semibold tracking-[0.08em] text-gold-200">
                Recent Activity
              </h2>
            </div>
            <Link
              href="/admin/activity"
              className="text-xs font-medium text-gold-300 hover:text-gold-200"
            >
              View All →
            </Link>
          </div>
          <div className="space-y-3 overflow-y-auto pr-1">
            {state.activities.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-gold-500/20 bg-charcoal-950/35 px-4 py-8 text-center text-xs text-purple-300">
                No event activity recorded yet.
              </p>
            ) : (
              state.activities.slice(0, 7).map((act) => (
                <div
                  key={act.id}
                  className="flex items-start gap-3 rounded-2xl border border-gold-500/14 bg-charcoal-950/40 p-3.5"
                >
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-gold-400 shadow-[0_0_8px_rgba(243,191,76,0.75)]" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs leading-relaxed text-purple-100">{act.message}</p>
                    <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-purple-300">
                      {act.actor} · {formatRelativeTime(act.timestamp)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Recent Submissions Strip */}
      <section className="crystal-panel rounded-3xl p-6">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold tracking-[0.08em] text-gold-200">
              Recent Submissions
            </h2>
            <p className="text-xs text-purple-300">Latest entries entering the crystal gallery</p>
          </div>
          <Link
            href="/admin/submissions"
            className="text-xs font-medium text-gold-300 hover:text-gold-200"
          >
            Open Gallery →
          </Link>
        </div>
        {state.submissions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gold-500/20 bg-charcoal-950/35 px-6 py-10 text-center text-xs text-purple-300">
            No meme submissions have been uploaded yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {state.submissions.slice(0, 4).map((sub) => {
              const team = state.teams.find((t) => t.id === sub.teamId);
              return (
                <Link
                  key={sub.id}
                  href="/admin/submissions"
                  className="group overflow-hidden rounded-2xl border border-gold-500/20 bg-charcoal-950/50 transition-all hover:border-gold-400/55"
                >
                  <div className="relative aspect-[4/3] overflow-hidden bg-charcoal-950">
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
                    <div className="absolute left-2.5 top-2.5">
                      <StatusBadge variant={sub.status} />
                    </div>
                  </div>
                  <div className="p-3.5">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gold-300">
                      Round {sub.roundId}
                      {sub.questionSlot ? ` · Q${sub.questionSlot}` : ""} ·{" "}
                      {team?.teamCode ?? sub.teamId}
                    </p>
                    <p className="mt-1 truncate text-sm font-semibold text-purple-100">{sub.title}</p>
                    <p className="mt-0.5 truncate text-[11px] text-purple-300">
                      {team?.name ?? sub.teamId}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
