export type RoundId = 1 | 2 | 3;

export type RoundStatus = "open" | "closed" | "disabled";

export type ParticipantRoundState = "locked" | "available" | "submitted" | "completed";

export type TimerStatus = "waiting" | "running" | "paused" | "completed";

export type SubmissionStatus = "pending" | "approved" | "shortlisted" | "rejected";

export type TeamRegistrationStatus = "active" | "disabled";

export type TeamRoundProgressStatus =
  | "locked"
  | "eligible"
  | "submitted"
  | "shortlisted"
  | "rejected"
  | "finalist"
  | "winner";

export interface Team {
  id: string; // UUID in Supabase mode
  teamCode?: string; // Display code e.g. "AIN-101"
  userId?: string; // Supabase auth.users.id
  name: string;
  leaderName: string;
  member2Name: string;
  member3Name: string;
  college: string;
  email: string;
  registrationStatus: TeamRegistrationStatus;
  loginStatus: "online" | "offline";
  registeredAt: string;
  lastActiveAt: string;
  roundProgress: Record<RoundId, TeamRoundProgressStatus>;
  /** Tracks whether the participant has seen the unlock animation for round 2/3 */
  unlockSeen: Record<2 | 3, boolean>;
}

export interface RoundConfig {
  id: RoundId;
  code: string;
  title: string;
  subtitle: string;
  themeDescription: string;
  artworkPath: string;
  artworkCaption: string;
  status: RoundStatus;
  enabled: boolean;
  instructions: string;
  deadlineIso: string;
  maxFileSizeMb: number;
  acceptedFormats: string[];
}

export interface RoundTimer {
  roundId: RoundId;
  durationSeconds: number;
  remainingSeconds: number;
  status: TimerStatus;
  /** Timestamp (ms) when timer last transitioned to running — ready for server sync */
  lastStartedAt: number | null;
  /** Persistent server-authoritative round start & end timestamps (ms) */
  startedAt?: number | null;
  endsAt?: number | null;
  updatedAt: string;
}

export interface MemeSubmission {
  id: string;
  teamId: string;
  roundId: RoundId;
  questionId?: string | null;
  questionSlot?: number | null;
  title: string;
  caption?: string;
  imageUrl: string;
  fileName: string;
  fileType: string;
  fileSizeKb: number;
  submittedAt: string;
  status: SubmissionStatus;
}

export interface ScoreBreakdown {
  submissionId: string;
  teamId: string;
  roundId: RoundId;
  creativity: number; // 0-25
  humour: number; // 0-25
  relevance: number; // 0-25
  originality: number; // 0-25
  total: number; // 0-100
  comments: string;
  scoredBy: string; // admin username
  updatedAt: string;
}

export interface AdminAccount {
  id: "saran" | "anusha" | "varshika";
  displayName: "Saran" | "Anusha" | "Varshika";
  username: "saran" | "anusha" | "varshika";
  role: string;
  status: "active";
  lastLoginAt: string | null;
  /** Frontend flag mirrored to admin_profiles.must_change_password on backend */
  passwordChanged: boolean;
  mustChangePassword?: boolean;
  passwordUpdatedAt: string | null;
}

export type ActivityCategory =
  | "auth"
  | "registration"
  | "submission"
  | "round"
  | "shortlist"
  | "judging"
  | "timer"
  | "results"
  | "admin";

export interface ActivityLog {
  id: string;
  category: ActivityCategory;
  actor: string;
  actorRole: "participant" | "admin" | "system";
  teamId?: string;
  roundId?: RoundId;
  message: string;
  timestamp: string;
}

export interface CompetitionSettings {
  resultsPublished: boolean;
  winnerTeamId: string | null;
  reducedMotion: boolean;
  particlesEnabled: boolean;
  activeBroadcastRound: RoundId;
  platformTagline: string;
  announcementBanner: string;
}

export interface SessionState {
  role: "guest" | "participant" | "admin";
  teamId: string | null;
  adminUsername: "saran" | "anusha" | "varshika" | null;
}

export interface ToastNotice {
  id: string;
  title: string;
  description?: string;
  tone?: "gold" | "purple" | "alert";
}

export interface LeaderboardRow {
  rank: number;
  team: Team;
  round1Score: number | null;
  round2Score: number | null;
  round3Score: number | null;
  totalScore: number;
  finalStatus: "Winner" | "Finalist" | "Shortlisted" | "Active" | "Completed" | "Disabled";
}

export type QuestionStatus = "draft" | "published";

export interface RoundQuestion {
  id: string;
  roundId: RoundId;
  slotNumber: number;
  promptText: string;
  status: QuestionStatus;
  createdByUsername: string;
  updatedByUsername: string;
  publishedAt: string | null;
  updatedAt: string;
}

export interface DemoStoreState {
  version: number;
  teams: Team[];
  rounds: Record<RoundId, RoundConfig>;
  timers: Record<RoundId, RoundTimer>;
  questions: RoundQuestion[];
  submissions: MemeSubmission[];
  scores: Record<string, ScoreBreakdown>;
  admins: AdminAccount[];
  activities: ActivityLog[];
  settings: CompetitionSettings;
  session: SessionState;
}
