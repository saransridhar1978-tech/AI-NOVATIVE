/**
 * Backend-Ready Service Interfaces
 * --------------------------------
 * Service contracts for authentication, storage, timers, and competition operations.
 * When connecting a backend (REST / GraphQL / database / auth / object storage),
 * implement these contracts without modifying UI components.
 */

import type {
  AdminAccount,
  MemeSubmission,
  RoundConfig,
  RoundId,
  RoundTimer,
  ScoreBreakdown,
  SubmissionStatus,
  Team,
} from "@/types/competition";

export interface AuthServiceContract {
  loginParticipant(email: string, password: string): Promise<{ team: Team }>;
  registerTeam(payload: {
    id: string;
    name: string;
    leaderName: string;
    member2Name: string;
    member3Name: string;
    college: string;
    email: string;
    password: string;
  }): Promise<{ team: Team }>;
  requestPasswordReset(email: string): Promise<{ accepted: boolean }>;
  loginAdmin(username: string, password: string): Promise<{ admin: AdminAccount }>;
  changeAdminOwnPassword(
    username: AdminAccount["username"],
    currentPassword: string,
    newPassword: string
  ): Promise<{ updatedAt: string }>;
  logout(): Promise<void>;
}

export interface SubmissionStorageContract {
  uploadMemeAsset(file: File, teamId: string, roundId: RoundId): Promise<{ imageUrl: string }>;
  submitRoundEntry(payload: Omit<MemeSubmission, "id" | "submittedAt" | "status">): Promise<MemeSubmission>;
  updateSubmissionStatus(submissionId: string, status: SubmissionStatus): Promise<void>;
}

export interface TimerSyncContract {
  fetchTimers(): Promise<Record<RoundId, RoundTimer>>;
  updateTimer(roundId: RoundId, patch: Partial<RoundTimer>): Promise<RoundTimer>;
  subscribeTimerTicks(cb: (timers: Record<RoundId, RoundTimer>) => void): () => void;
}

export interface CompetitionManagementContract {
  updateRoundConfig(roundId: RoundId, patch: Partial<RoundConfig>): Promise<RoundConfig>;
  shortlistTeamForNextRound(teamId: string, completedRound: RoundId): Promise<void>;
  rejectTeamInRound(teamId: string, roundId: RoundId): Promise<void>;
  saveJudgeScore(score: Omit<ScoreBreakdown, "total" | "updatedAt">): Promise<ScoreBreakdown>;
  publishResults(published: boolean): Promise<void>;
  declareWinner(teamId: string | null): Promise<void>;
}
