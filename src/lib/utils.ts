import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { LeaderboardRow, RoundId, ScoreBreakdown, Team } from "@/types/competition";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatHMS(totalSeconds: number): {
  hours: string;
  minutes: string;
  seconds: string;
  formatted: string;
} {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  const hours = String(h).padStart(2, "0");
  const minutes = String(m).padStart(2, "0");
  const seconds = String(s).padStart(2, "0");
  return { hours, minutes, seconds, formatted: `${hours} : ${minutes} : ${seconds}` };
}

export function formatRelativeTime(iso: string | null): string {
  if (!iso) return "Never";
  const time = new Date(iso).getTime();
  if (Number.isNaN(time)) return "—";
  const diffSec = Math.round((Date.now() - time) / 1000);
  if (diffSec < 10) return "Just now";
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

export function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-IN", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function computeLeaderboard(
  teams: Team[],
  scores: Record<string, ScoreBreakdown>,
  winnerTeamId: string | null
): LeaderboardRow[] {
  const scoreValues = Object.values(scores);

  const rows: Omit<LeaderboardRow, "rank">[] = teams.map((team) => {
    const teamScores = scoreValues.filter((s) => s.teamId === team.id);
    const getRoundScore = (roundId: RoundId): number | null => {
      const match = teamScores.find((s) => s.roundId === roundId);
      return match ? match.total : null;
    };

    const round1Score = getRoundScore(1);
    const round2Score = getRoundScore(2);
    const round3Score = getRoundScore(3);
    const totalScore = (round1Score ?? 0) + (round2Score ?? 0) + (round3Score ?? 0);

    let finalStatus: LeaderboardRow["finalStatus"] = "Active";
    if (winnerTeamId === team.id || team.roundProgress[3] === "winner") {
      finalStatus = "Winner";
    } else if (team.registrationStatus === "disabled") {
      finalStatus = "Disabled";
    } else if (team.roundProgress[3] === "submitted" || team.roundProgress[3] === "finalist" || round3Score !== null) {
      finalStatus = "Finalist";
    } else if (team.roundProgress[2] === "shortlisted" || team.roundProgress[3] === "eligible") {
      finalStatus = "Shortlisted";
    } else if (round1Score !== null && team.roundProgress[2] === "locked") {
      finalStatus = "Completed";
    }

    return {
      team,
      round1Score,
      round2Score,
      round3Score,
      totalScore,
      finalStatus,
    };
  });

  rows.sort((a, b) => {
    if (a.finalStatus === "Winner" && b.finalStatus !== "Winner") return -1;
    if (b.finalStatus === "Winner" && a.finalStatus !== "Winner") return 1;
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    return (b.round3Score ?? 0) - (a.round3Score ?? 0);
  });

  return rows.map((row, idx) => ({ ...row, rank: idx + 1 }));
}

export function exportLeaderboardToCsv(rows: LeaderboardRow[]): string {
  const header = [
    "Rank",
    "Team ID",
    "Team Name",
    "College",
    "Round 1 Score",
    "Round 2 Score",
    "Round 3 Score",
    "Total Score",
    "Final Status",
  ];
  const escape = (val: string | number | null) => {
    const str = val === null ? "" : String(val);
    return `"${str.replace(/"/g, '""')}"`;
  };
  const body = rows.map((r) =>
    [
      r.rank,
      r.team.teamCode ?? r.team.id,
      r.team.name,
      r.team.college,
      r.round1Score ?? "—",
      r.round2Score ?? "—",
      r.round3Score ?? "—",
      r.totalScore,
      r.finalStatus,
    ]
      .map(escape)
      .join(",")
  );
  return [header.join(","), ...body].join("\n");
}

export function downloadTextFile(filename: string, content: string, mimeType = "text/plain") {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function createId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 8).toUpperCase()}-${Date.now().toString(36).slice(-4)}`;
}

export type EffectiveRoundState = "not_started" | "open" | "closed";

export function getEffectiveRoundState(
  round: { enabled: boolean; status: string },
  timer: { status: string; endsAt?: number | null },
  serverNowMs: number
): {
  phase: EffectiveRoundState;
  isExpired: boolean;
  canSubmit: boolean;
  statusBanner: string | null;
} {
  const hasEndsAt = typeof timer.endsAt === "number" && !Number.isNaN(timer.endsAt);
  const isExpired =
    timer.status === "completed" ||
    (timer.status === "running" && hasEndsAt && serverNowMs >= (timer.endsAt as number));

  if (!round.enabled || round.status === "closed" || round.status === "disabled" || isExpired) {
    return {
      phase: "closed",
      isExpired,
      canSubmit: false,
      statusBanner: "ROUND ENDED – SUBMISSIONS CLOSED",
    };
  }
  if (timer.status === "running" && hasEndsAt && serverNowMs < (timer.endsAt as number)) {
    return {
      phase: "open",
      isExpired: false,
      canSubmit: true,
      statusBanner: null,
    };
  }
  return {
    phase: "not_started",
    isExpired: false,
    canSubmit: false,
    statusBanner:
      timer.status === "paused"
        ? "Round Paused – Submissions Temporarily Disabled"
        : "Round Not Started Yet – Awaiting Admin Start",
  };
}
