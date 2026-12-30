import type {
  AdminAccount,
  DemoStoreState,
  MemeSubmission,
  RoundConfig,
  RoundId,
  RoundTimer,
  ScoreBreakdown,
  Team,
  ActivityLog,
} from "@/types/competition";

export const DEMO_STORAGE_KEY = "ai_novative_meme_maker_state_v1";

export const INITIAL_ADMINS: AdminAccount[] = [
  {
    id: "saran",
    displayName: "Saran",
    username: "saran",
    role: "Lead Curator & Jury Chair",
    status: "active",
    lastLoginAt: null,
    passwordChanged: false,
    passwordUpdatedAt: null,
  },
  {
    id: "anusha",
    displayName: "Anusha",
    username: "anusha",
    role: "Creative Director & Judge",
    status: "active",
    lastLoginAt: null,
    passwordChanged: false,
    passwordUpdatedAt: null,
  },
  {
    id: "varshika",
    displayName: "Varshika",
    username: "varshika",
    role: "Operations Curator & Judge",
    status: "active",
    lastLoginAt: null,
    passwordChanged: false,
    passwordUpdatedAt: null,
  },
];

export const INITIAL_ROUNDS: Record<RoundId, RoundConfig> = {
  1: {
    id: 1,
    code: "ROUND 01",
    title: "ROUND 1 – MEME CHALLENGE",
    subtitle: "The Spark of Satire",
    themeDescription:
      "Transform everyday collegiate life into sharp, unmistakable visual humour. Original framing, crisp typography, and cultural timing define Round 1.",
    artworkPath: "/images/rounds/round-1.svg",
    artworkCaption: "Faceted prism refracting golden sparks of imagination",
    status: "open",
    enabled: true,
    instructions:
      "Submit one original single-frame meme depicting campus life, creative deadlines, or digital culture. Accepted formats: JPG, JPEG, PNG, or WEBP (max 5 MB). Watermarks, recycled viral edits, and offensive content are disqualified. Teams must submit before the Round 1 crystal timer reaches zero to qualify for Round 2 shortlisting.",
    deadlineIso: "",
    maxFileSizeMb: 5,
    acceptedFormats: ["JPG", "JPEG", "PNG", "WEBP"],
  },
  2: {
    id: 2,
    code: "ROUND 02",
    title: "ROUND 2 – MEME CHALLENGE",
    subtitle: "Refined Wit & Craft",
    themeDescription:
      "Only shortlisted trios advance here. Elevate visual storytelling with layered irony, unexpected analogies, and bespoke composition worthy of a gallery.",
    artworkPath: "/images/rounds/round-2.svg",
    artworkCaption: "Interlocking glass masks suspended in gilded orbital rings",
    status: "open",
    enabled: true,
    instructions:
      "Unlocked exclusively for teams shortlisted after Round 1. Craft a high-concept meme exploring teamwork, ambition, or modern technology paradoxes. Strong visual hierarchy and original captions score highest across Humour and Originality. Submit before the countdown closes to earn your place in the Final Meme Challenge.",
    deadlineIso: "",
    maxFileSizeMb: 5,
    acceptedFormats: ["JPG", "JPEG", "PNG", "WEBP"],
  },
  3: {
    id: 3,
    code: "ROUND 03",
    title: "ROUND 3 – FINAL MEME CHALLENGE",
    subtitle: "The Sovereign Finale",
    themeDescription:
      "The pinnacle championship round. Deliver a museum-grade finale piece combining cultural resonance, fearless wit, and iconic visual execution.",
    artworkPath: "/images/rounds/round-3.svg",
    artworkCaption: "Crystalline championship chalice glowing with liquid gold",
    status: "open",
    enabled: true,
    instructions:
      "Reserved exclusively for Finalists shortlisted from Round 2. Present your magnum opus meme—the single piece that defines your team's comedic signature. All four judging criteria (Creativity, Humour, Relevance, Originality) carry equal weight out of 100 points. The crowned champion is revealed upon admin result publication.",
    deadlineIso: "",
    maxFileSizeMb: 5,
    acceptedFormats: ["JPG", "JPEG", "PNG", "WEBP"],
  },
};

export const INITIAL_TIMERS: Record<RoundId, RoundTimer> = {
  1: {
    roundId: 1,
    durationSeconds: 3600,
    remainingSeconds: 3600,
    status: "waiting",
    lastStartedAt: null,
    startedAt: null,
    endsAt: null,
    updatedAt: "",
  },
  2: {
    roundId: 2,
    durationSeconds: 1800,
    remainingSeconds: 1800,
    status: "waiting",
    lastStartedAt: null,
    startedAt: null,
    endsAt: null,
    updatedAt: "",
  },
  3: {
    roundId: 3,
    durationSeconds: 1800,
    remainingSeconds: 1800,
    status: "waiting",
    lastStartedAt: null,
    startedAt: null,
    endsAt: null,
    updatedAt: "",
  },
};

// Strictly empty production baselines — no fake teams, submissions, scores, or activity logs.
export const INITIAL_TEAMS: Team[] = [];
export const INITIAL_SUBMISSIONS: MemeSubmission[] = [];
export const INITIAL_SCORES: Record<string, ScoreBreakdown> = {};
export const INITIAL_ACTIVITIES: ActivityLog[] = [];

export function createInitialDemoState(): DemoStoreState {
  return {
    version: 1,
    teams: INITIAL_TEAMS,
    rounds: INITIAL_ROUNDS,
    timers: INITIAL_TIMERS,
    questions: [],
    submissions: INITIAL_SUBMISSIONS,
    scores: INITIAL_SCORES,
    admins: INITIAL_ADMINS,
    activities: INITIAL_ACTIVITIES,
    settings: {
      resultsPublished: false,
      winnerTeamId: null,
      reducedMotion: false,
      particlesEnabled: true,
      activeBroadcastRound: 1,
      platformTagline: "AI NOVATIVE – MEME MAKER",
      announcementBanner:
        "Round 1 is live. Submit your original meme before the crystal timer expires to qualify for Round 2 shortlisting.",
    },
    session: {
      role: "guest",
      teamId: null,
      adminUsername: null,
    },
  };
}
