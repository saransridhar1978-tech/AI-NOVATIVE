import type {
  ActivityLog,
  AdminAccount,
  CompetitionSettings,
  MemeSubmission,
  RoundConfig,
  RoundId,
  RoundQuestion,
  RoundTimer,
  ScoreBreakdown,
  Team,
  TeamRoundProgressStatus,
} from "@/types/competition";

type Row = Record<string, unknown>;

export function mapRoundRow(r: Row): RoundConfig {
  const id = (Number(r.id) as RoundId) || 1;
  return {
    id,
    code: String(r.code ?? `ROUND 0${id}`),
    title: String(r.title ?? `ROUND ${id}`),
    subtitle: String(r.subtitle ?? ""),
    themeDescription: String(r.theme_description ?? ""),
    artworkPath: String(r.artwork_path ?? `/images/rounds/round-${id}.svg`),
    artworkCaption: String(r.artwork_caption ?? ""),
    status: (r.status as RoundConfig["status"]) ?? "open",
    enabled: Boolean(r.enabled ?? true),
    instructions: String(r.instructions ?? ""),
    deadlineIso: r.deadline_at ? String(r.deadline_at) : "",
    maxFileSizeMb: Number(r.max_file_size_mb ?? 5),
    acceptedFormats: ["JPG", "JPEG", "PNG", "WEBP"],
  };
}

export function mapTimerRow(t: Row): RoundTimer {
  const roundId = (Number(t.round_id) as RoundId) || 1;
  return {
    roundId,
    durationSeconds: Number(t.duration_seconds ?? 2700),
    remainingSeconds: Number(t.remaining_seconds ?? 2700),
    status: (t.status as RoundTimer["status"]) ?? "waiting",
    lastStartedAt: t.last_started_at ? new Date(String(t.last_started_at)).getTime() : null,
    startedAt: t.started_at ? new Date(String(t.started_at)).getTime() : null,
    endsAt: t.ends_at ? new Date(String(t.ends_at)).getTime() : null,
    updatedAt: String(t.updated_at ?? new Date().toISOString()),
  };
}

export function mapTeamRow(t: Row, progressRows: Row[]): Team {
  const teamUuid = String(t.id);
  const mine = progressRows.filter((p) => String(p.team_id) === teamUuid);
  const statusOf = (r: RoundId): TeamRoundProgressStatus => {
    const match = mine.find((p) => Number(p.round_id) === r);
    return (match?.status as TeamRoundProgressStatus) ?? (r === 1 ? "eligible" : "locked");
  };
  const seenOf = (r: 2 | 3): boolean => {
    const match = mine.find((p) => Number(p.round_id) === r);
    return Boolean(match?.unlock_seen ?? false);
  };

  return {
    id: teamUuid,
    teamCode: String(t.team_code ?? teamUuid.slice(0, 7)),
    userId: t.user_id ? String(t.user_id) : undefined,
    name: String(t.name ?? ""),
    leaderName: String(t.leader_name ?? ""),
    member2Name: String(t.member_2_name ?? ""),
    member3Name: String(t.member_3_name ?? ""),
    college: String(t.college ?? ""),
    email: String(t.email ?? ""),
    registrationStatus: (t.registration_status as Team["registrationStatus"]) ?? "active",
    loginStatus: (t.login_status as Team["loginStatus"]) ?? "offline",
    registeredAt: String(t.created_at ?? new Date().toISOString()),
    lastActiveAt: String(t.last_active_at ?? new Date().toISOString()),
    roundProgress: { 1: statusOf(1), 2: statusOf(2), 3: statusOf(3) },
    unlockSeen: { 2: seenOf(2), 3: seenOf(3) },
  };
}

export function mapSubmissionRow(s: Row): MemeSubmission {
  return {
    id: String(s.id),
    teamId: String(s.team_id),
    roundId: (Number(s.round_id) as RoundId) || 1,
    questionId: s.question_id ? String(s.question_id) : null,
    questionSlot: s.question_slot !== null && s.question_slot !== undefined ? Number(s.question_slot) : null,
    title: String(s.title ?? ""),
    caption: s.caption ? String(s.caption) : undefined,
    imageUrl: String(s.signed_url ?? s.public_url ?? ""),
    fileName: String(s.file_name ?? "meme.webp"),
    fileType: String(s.mime_type ?? "image/webp"),
    fileSizeKb: Math.max(1, Math.round(Number(s.file_size_bytes ?? 0) / 1024)),
    submittedAt: String(s.submitted_at ?? new Date().toISOString()),
    status: (s.status as MemeSubmission["status"]) ?? "pending",
  };
}

export function mapScoreRow(sc: Row): ScoreBreakdown {
  return {
    submissionId: String(sc.submission_id),
    teamId: String(sc.team_id),
    roundId: (Number(sc.round_id) as RoundId) || 1,
    creativity: Number(sc.creativity ?? 0),
    humour: Number(sc.humour ?? 0),
    relevance: Number(sc.relevance ?? 0),
    originality: Number(sc.originality ?? 0),
    total: Number(sc.total ?? 0),
    comments: String(sc.comments ?? ""),
    scoredBy: String(sc.scored_by_username ?? "admin"),
    updatedAt: String(sc.updated_at ?? new Date().toISOString()),
  };
}

export function mapAdminRow(a: Row): AdminAccount {
  const username = (String(a.username) as AdminAccount["username"]) || "saran";
  return {
    id: username,
    displayName: (String(a.display_name) as AdminAccount["displayName"]) || "Saran",
    username,
    role: String(a.role ?? "Competition Curator"),
    status: "active",
    lastLoginAt: a.last_login_at ? String(a.last_login_at) : null,
    passwordChanged: !Boolean(a.must_change_password ?? true),
    mustChangePassword: Boolean(a.must_change_password ?? true),
    passwordUpdatedAt: a.password_changed_at ? String(a.password_changed_at) : null,
  };
}

export function mapActivityRow(act: Row): ActivityLog {
  return {
    id: String(act.id),
    category: (act.category as ActivityLog["category"]) ?? "admin",
    actor: String(act.actor_name ?? "System"),
    actorRole: (act.actor_role as ActivityLog["actorRole"]) ?? "system",
    teamId: act.team_id ? String(act.team_id) : undefined,
    roundId: act.round_id ? (Number(act.round_id) as RoundId) : undefined,
    message: String(act.message ?? ""),
    timestamp: String(act.created_at ?? new Date().toISOString()),
  };
}

export function mapSettingsRow(s: Row, prev?: CompetitionSettings): CompetitionSettings {
  return {
    resultsPublished: Boolean(s.results_published ?? false),
    winnerTeamId: s.winner_team_id ? String(s.winner_team_id) : null,
    activeBroadcastRound: ((Number(s.active_broadcast_round) as RoundId) || 1),
    announcementBanner: String(s.announcement_banner ?? prev?.announcementBanner ?? ""),
    platformTagline: String(s.platform_tagline ?? "AI NOVATIVE – MEME MAKER"),
    reducedMotion: prev?.reducedMotion ?? Boolean(s.reduced_motion_default ?? false),
    particlesEnabled: prev?.particlesEnabled ?? Boolean(s.particles_default ?? true),
  };
}

export function mapQuestionRow(q: Row): RoundQuestion {
  return {
    id: String(q.id),
    roundId: (Number(q.round_id) as RoundId) || 1,
    slotNumber: Number(q.slot_number ?? 1),
    promptText: String(q.prompt_text ?? ""),
    status: q.status === "published" ? "published" : "draft",
    createdByUsername: String(q.created_by_username ?? ""),
    updatedByUsername: String(q.updated_by_username ?? ""),
    publishedAt: q.published_at ? String(q.published_at) : null,
    updatedAt: String(q.updated_at ?? new Date().toISOString()),
  };
}
