"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { createInitialDemoState, DEMO_STORAGE_KEY } from "@/data/mockData";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { MEME_STORAGE_BUCKET } from "@/lib/supabase/env";
import {
  mapActivityRow,
  mapAdminRow,
  mapQuestionRow,
  mapRoundRow,
  mapScoreRow,
  mapSettingsRow,
  mapSubmissionRow,
  mapTeamRow,
  mapTimerRow,
} from "@/lib/supabase/mappers";
import { compressMemeImage, type CompressedImageResult } from "@/lib/imageCompression";
import { createId } from "@/lib/utils";
import type {
  ActivityCategory,
  AdminAccount,
  CompetitionSettings,
  DemoStoreState,
  MemeSubmission,
  RoundConfig,
  RoundId,
  RoundTimer,
  ScoreBreakdown,
  SubmissionStatus,
  Team,
  TimerStatus,
  ToastNotice,
} from "@/types/competition";

interface RegisterTeamPayload {
  id: string;
  name: string;
  leaderName: string;
  member2Name: string;
  member3Name: string;
  college: string;
  email: string;
  password?: string;
  confirmPassword?: string;
}

interface DemoStoreContextValue {
  state: DemoStoreState;
  hydrated: boolean;
  backendMode: "preview" | "supabase";
  supabaseConnected: boolean;
  toasts: ToastNotice[];
  dismissToast: (id: string) => void;
  pushToast: (notice: Omit<ToastNotice, "id">) => void;
  refreshFromServer: () => Promise<void>;

  // Derived helpers
  currentTeam: Team | null;
  currentAdmin: AdminAccount | null;
  getRemainingSeconds: (roundId: RoundId) => number;
  getServerNowMs: () => number;

  // Auth (live Supabase when configured, preview simulation otherwise)
  loginParticipant: (email: string) => { ok: boolean; error?: string; team?: Team };
  loginParticipantAsync: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string; team?: Team }>;
  registerTeam: (payload: RegisterTeamPayload) => { ok: boolean; error?: string; team?: Team };
  registerTeamAsync: (
    payload: RegisterTeamPayload
  ) => Promise<{ ok: boolean; error?: string; requiresEmailConfirmation?: boolean; team?: Team }>;
  loginAdmin: (username: string) => { ok: boolean; error?: string; admin?: AdminAccount };
  loginAdminAsync: (
    username: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string; mustChangePassword?: boolean; admin?: AdminAccount }>;
  changeAdminOwnPasswordAsync: (
    username: AdminAccount["username"],
    currentPassword: string,
    newPassword: string,
    confirmPassword: string
  ) => Promise<{ ok: boolean; error?: string }>;
  logout: () => void;
  logoutAsync: () => Promise<void>;

  // Team Management
  toggleTeamParticipation: (teamId: string, enable: boolean) => void;
  markUnlockSeen: (teamId: string, roundId: 2 | 3) => void;

  // Round Management
  updateRoundConfig: (roundId: RoundId, patch: Partial<RoundConfig>, logMessage?: string) => void;
  startRoundAsync: (
    roundId: RoundId,
    durationSeconds?: number
  ) => Promise<{ ok: boolean; error?: string }>;
  closeRoundAsync: (roundId: RoundId) => Promise<{ ok: boolean; error?: string }>;
  saveRoundQuestionsAsync: (
    roundId: RoundId,
    action: "save_draft" | "publish",
    items: string[]
  ) => Promise<{ ok: boolean; error?: string }>;
  shortlistTeamForNextRound: (teamId: string, completedRound: RoundId) => void;
  rejectTeamInRound: (teamId: string, roundId: RoundId) => void;
  revertTeamRoundDecision: (teamId: string, roundId: RoundId) => void;

  // Timer Management
  setTimerDuration: (roundId: RoundId, durationSeconds: number) => void;
  setTimerStatus: (roundId: RoundId, status: TimerStatus) => void;
  resetTimer: (roundId: RoundId) => void;
  setActiveBroadcastRound: (roundId: RoundId) => void;

  // Submissions
  submitMeme: (payload: {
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
  }) => MemeSubmission;
  submitMemeWithStorageAsync: (payload: {
    teamId: string;
    roundId: RoundId;
    questionId?: string | null;
    questionSlot?: number | null;
    title: string;
    caption?: string;
    file?: File | null;
    previewDataUrl: string;
    fileName: string;
    fileType: string;
    fileSizeKb: number;
  }) => Promise<{ ok: boolean; error?: string; compression?: CompressedImageResult }>;
  updateSubmissionStatus: (submissionId: string, status: SubmissionStatus) => void;

  // Judging & Scoring
  saveScore: (payload: {
    submissionId: string;
    teamId: string;
    roundId: RoundId;
    creativity: number;
    humour: number;
    relevance: number;
    originality: number;
    comments: string;
    scoredBy: string;
  }) => ScoreBreakdown;

  // Results & Settings
  updateSettings: (patch: Partial<CompetitionSettings>) => void;
  declareWinner: (teamId: string | null) => void;
  markAdminPasswordChanged: (username: AdminAccount["username"]) => void;
  clearLocalUploads: () => void;
  resetDemoData: () => void;
}

const DemoStoreContext = createContext<DemoStoreContextValue | null>(null);
const CHANNEL_NAME = "ai_novative_meme_maker_sync_v1";

function safeReadStorage(): DemoStoreState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DemoStoreState;
    if (!parsed || parsed.version !== 1 || !parsed.teams || !parsed.rounds || !parsed.timers) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function safeWriteStorage(state: DemoStoreState) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Gracefully ignore storage quota issues for large local previews.
  }
}

export function DemoStoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<DemoStoreState>(() => createInitialDemoState());
  const [hydrated, setHydrated] = useState(false);
  const [backendMode, setBackendMode] = useState<"preview" | "supabase">("preview");
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  const [serverClockOffsetMs, setServerClockOffsetMs] = useState<number>(0);
  const [toasts, setToasts] = useState<ToastNotice[]>([]);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const skipBroadcastRef = useRef(false);
  const inFlightRefreshRef = useRef<Promise<void> | null>(null);
  const realtimeChannelKeyRef = useRef<string | null>(null);
  const expirySyncFiredRef = useRef<Set<string>>(new Set());

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((notice: Omit<ToastNotice, "id">) => {
    const id = createId("TST");
    setToasts((prev) => [...prev.slice(-3), { ...notice, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const applyServerSnapshot = useCallback((payload: Record<string, unknown>) => {
    if (payload.mode !== "supabase" || !payload.configured) {
      setBackendMode("preview");
      return;
    }
    setBackendMode("supabase");
    if (typeof payload.serverTime === "string") {
      const serverMs = new Date(payload.serverTime).getTime();
      if (!Number.isNaN(serverMs)) {
        setServerClockOffsetMs(serverMs - Date.now());
      }
    }
    setState((prev) => {
      const roundsArr = Array.isArray(payload.rounds) ? payload.rounds : [];
      const timersArr = Array.isArray(payload.timers) ? payload.timers : [];
      const nextRounds = { ...prev.rounds };
      const nextTimers = { ...prev.timers };

      roundsArr.forEach((r) => {
        const mapped = mapRoundRow(r as Record<string, unknown>);
        nextRounds[mapped.id] = mapped;
      });
      timersArr.forEach((t) => {
        const mapped = mapTimerRow(t as Record<string, unknown>);
        nextTimers[mapped.roundId] = mapped;
      });

      const nextSettings = payload.settings
        ? mapSettingsRow(payload.settings as Record<string, unknown>, prev.settings)
        : prev.settings;

      const role = payload.role as "guest" | "participant" | "admin";
      if (role === "admin") {
        const progressArr = (Array.isArray(payload.progress) ? payload.progress : []) as Record<
          string,
          unknown
        >[];
        const teams = ((Array.isArray(payload.teams) ? payload.teams : []) as Record<
          string,
          unknown
        >[]).map((t) => mapTeamRow(t, progressArr));
        const submissions = ((Array.isArray(payload.submissions) ? payload.submissions : []) as Record<
          string,
          unknown
        >[]).map(mapSubmissionRow);
        const questions = ((Array.isArray(payload.questions) ? payload.questions : []) as Record<
          string,
          unknown
        >[]).map(mapQuestionRow);
        const scores: Record<string, ScoreBreakdown> = {};
        ((Array.isArray(payload.scores) ? payload.scores : []) as Record<string, unknown>[]).forEach(
          (sc) => {
            const mapped = mapScoreRow(sc);
            scores[mapped.submissionId] = mapped;
          }
        );
        const admins = ((Array.isArray(payload.admins) ? payload.admins : []) as Record<
          string,
          unknown
        >[]).map(mapAdminRow);
        const activities = ((Array.isArray(payload.activities) ? payload.activities : []) as Record<
          string,
          unknown
        >[]).map(mapActivityRow);
        const curAdmin = payload.currentAdmin
          ? mapAdminRow(payload.currentAdmin as Record<string, unknown>)
          : null;

        return {
          ...prev,
          rounds: nextRounds,
          timers: nextTimers,
          settings: nextSettings,
          teams,
          questions,
          submissions,
          scores,
          admins: admins.length > 0 ? admins : prev.admins,
          activities,
          session: {
            role: "admin",
            teamId: null,
            adminUsername: curAdmin?.username ?? null,
          },
        };
      }

      if (role === "participant" && payload.currentTeam) {
        const progressArr = (Array.isArray(payload.progress) ? payload.progress : []) as Record<
          string,
          unknown
        >[];
        const myTeam = mapTeamRow(payload.currentTeam as Record<string, unknown>, progressArr);
        const submissions = ((Array.isArray(payload.submissions) ? payload.submissions : []) as Record<
          string,
          unknown
        >[]).map(mapSubmissionRow);
        const questions = ((Array.isArray(payload.questions) ? payload.questions : []) as Record<
          string,
          unknown
        >[]).map(mapQuestionRow);
        const scores: Record<string, ScoreBreakdown> = {};
        ((Array.isArray(payload.scores) ? payload.scores : []) as Record<string, unknown>[]).forEach(
          (sc) => {
            const mapped = mapScoreRow(sc);
            scores[mapped.submissionId] = mapped;
          }
        );
        const lbRows = Array.isArray(payload.leaderboard)
          ? (payload.leaderboard as Record<string, unknown>[])
          : [];
        const lbTeams: Team[] = lbRows
          .filter((r) => String(r.team_id) !== myTeam.id)
          .map((r) => ({
            id: String(r.team_id),
            teamCode: String(r.team_code),
            name: String(r.team_name),
            leaderName: "",
            member2Name: "",
            member3Name: "",
            college: String(r.college ?? ""),
            email: "",
            registrationStatus: r.final_status === "Disabled" ? "disabled" : "active",
            loginStatus: "offline",
            registeredAt: "",
            lastActiveAt: "",
            roundProgress: {
              1: r.round_1_score !== null ? "shortlisted" : "eligible",
              2: r.round_2_score !== null ? "shortlisted" : "locked",
              3: r.final_status === "Winner" ? "winner" : r.final_status === "Finalist" ? "finalist" : "locked",
            },
            unlockSeen: { 2: true, 3: true },
          }));
        lbRows.forEach((r) => {
          if (r.round_1_score !== null) {
            const sid = `lb-${r.team_id}-1`;
            if (!scores[sid]) {
              scores[sid] = {
                submissionId: sid,
                teamId: String(r.team_id),
                roundId: 1,
                creativity: 0,
                humour: 0,
                relevance: 0,
                originality: 0,
                total: Number(r.round_1_score),
                comments: "",
                scoredBy: "jury",
                updatedAt: "",
              };
            }
          }
          if (r.round_2_score !== null) {
            const sid = `lb-${r.team_id}-2`;
            if (!scores[sid]) {
              scores[sid] = {
                submissionId: sid,
                teamId: String(r.team_id),
                roundId: 2,
                creativity: 0,
                humour: 0,
                relevance: 0,
                originality: 0,
                total: Number(r.round_2_score),
                comments: "",
                scoredBy: "jury",
                updatedAt: "",
              };
            }
          }
          if (r.round_3_score !== null) {
            const sid = `lb-${r.team_id}-3`;
            if (!scores[sid]) {
              scores[sid] = {
                submissionId: sid,
                teamId: String(r.team_id),
                roundId: 3,
                creativity: 0,
                humour: 0,
                relevance: 0,
                originality: 0,
                total: Number(r.round_3_score),
                comments: "",
                scoredBy: "jury",
                updatedAt: "",
              };
            }
          }
        });

        return {
          ...prev,
          rounds: nextRounds,
          timers: nextTimers,
          settings: nextSettings,
          teams: [myTeam, ...lbTeams],
          questions,
          submissions,
          scores,
          session: { role: "participant", teamId: myTeam.id, adminUsername: null },
        };
      }

      return {
        ...prev,
        rounds: nextRounds,
        timers: nextTimers,
        settings: nextSettings,
        questions: [],
        session: { role: "guest", teamId: null, adminUsername: null },
      };
    });
  }, []);

  const refreshFromServer = useCallback(async () => {
    if (inFlightRefreshRef.current) {
      return inFlightRefreshRef.current;
    }
    const task = (async () => {
      try {
        const res = await fetch("/api/competition/state", { cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json()) as Record<string, unknown>;
        applyServerSnapshot(json);
      } catch {
        // Remain cleanly in current state if transiently unreachable
      } finally {
        inFlightRefreshRef.current = null;
      }
    })();
    inFlightRefreshRef.current = task;
    return task;
  }, [applyServerSnapshot]);

  // Hydrate: try live Supabase API first, else load local preview state
  useEffect(() => {
    let active = true;
    const init = async () => {
      const sb = createSupabaseBrowserClient();
      if (sb) {
        await refreshFromServer();
      } else {
        const stored = safeReadStorage();
        if (stored && active) {
          skipBroadcastRef.current = true;
          setState(stored);
        }
        setBackendMode("preview");
      }
      if (active) setHydrated(true);
    };
    void init();
    return () => {
      active = false;
    };
  }, [refreshFromServer]);

  // Selective, deduplicated Supabase Realtime (Nano Compute optimized)
  //  - Guests do NOT hold open Realtime sockets (saves all 200 slots for active teams & 3 admins)
  //  - Patches timers/rounds/settings/shortlists/leaderboard IN-MEMORY from payload.new (0 refetch storm!)
  //  - Participants ONLY subscribe to their own team_id on shortlists, and leaderboard only when published
  useEffect(() => {
    if (backendMode !== "supabase") return;
    if (state.session.role === "guest") return;
    const sb = createSupabaseBrowserClient();
    if (!sb) return;

    const isAdmin = state.session.role === "admin";
    const myTeamId = state.session.role === "participant" ? state.session.teamId : null;
    if (!isAdmin && !myTeamId) return;

    const lbAllowed = isAdmin || state.settings.resultsPublished;
    const channelKey = `ai-novative-live:${state.session.role}:${myTeamId ?? "curators"}:${lbAllowed ? "lb" : "nolb"}`;
    if (realtimeChannelKeyRef.current === channelKey) return;
    realtimeChannelKeyRef.current = channelKey;

    const channel = sb
      .channel(channelKey)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "timers" },
        (payload: { new?: Record<string, unknown> }) => {
          if (!payload.new) return;
          const mapped = mapTimerRow(payload.new);
          setState((prev) => ({
            ...prev,
            timers: { ...prev.timers, [mapped.roundId]: mapped },
          }));
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "rounds" },
        (payload: { new?: Record<string, unknown> }) => {
          if (!payload.new) return;
          const mapped = mapRoundRow(payload.new);
          setState((prev) => ({
            ...prev,
            rounds: { ...prev.rounds, [mapped.id]: mapped },
          }));
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "competition_settings" },
        (payload: { new?: Record<string, unknown> }) => {
          if (!payload.new) return;
          setState((prev) => ({
            ...prev,
            settings: mapSettingsRow(payload.new!, prev.settings),
          }));
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "shortlists",
          ...(myTeamId ? { filter: `team_id=eq.${myTeamId}` } : {}),
        },
        (payload: { new?: Record<string, unknown> }) => {
          const row = payload.new;
          if (!row) return;
          const targetTeamId = String(row.team_id ?? "");
          const rId = Number(row.round_id) as RoundId;
          if (myTeamId && targetTeamId !== myTeamId) return; // defense in depth
          if (![1, 2, 3].includes(rId)) return;
          setState((prev) => ({
            ...prev,
            teams: prev.teams.map((t) => {
              if (t.id !== targetTeamId) return t;
              return {
                ...t,
                roundProgress: {
                  ...t.roundProgress,
                  [rId]: row.status as Team["roundProgress"][RoundId],
                },
                unlockSeen:
                  rId === 2 || rId === 3
                    ? { ...t.unlockSeen, [rId]: Boolean(row.unlock_seen ?? false) }
                    : t.unlockSeen,
              };
            }),
          }));
        }
      );

    if (lbAllowed) {
      channel.on(
        "postgres_changes",
        { event: "*", schema: "public", table: "leaderboard" },
        (payload: { new?: Record<string, unknown> }) => {
          const r = payload.new;
          if (!r) return;
          if (!isAdmin && !r.is_published) return;
          const tid = String(r.team_id ?? "");
          if (!tid) return;
          // Jittered coalescing refresh keeps standings consistent without thundering herd
          window.setTimeout(() => void refreshFromServer(), 350 + Math.random() * 900);
        }
      );
    }

    // Round questions Realtime: RLS delivers ONLY published rows for unlocked rounds to participants
    channel.on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "round_questions",
        ...(isAdmin ? {} : { filter: "status=eq.published" }),
      },
      (payload: { new?: Record<string, unknown> }) => {
        if (!isAdmin && payload.new && payload.new.status !== "published") return;
        window.setTimeout(() => void refreshFromServer(), 350 + Math.random() * 900);
      }
    );

    channel.subscribe();

    return () => {
      if (realtimeChannelKeyRef.current === channelKey) {
        realtimeChannelKeyRef.current = null;
      }
      void sb.removeChannel(channel);
    };
  }, [backendMode, state.session.role, state.session.teamId, state.settings.resultsPublished, refreshFromServer]);

  // Cross-tab BroadcastChannel sync for offline Preview mode
  useEffect(() => {
    if (typeof window === "undefined" || backendMode === "supabase") return;
    if ("BroadcastChannel" in window) {
      const ch = new BroadcastChannel(CHANNEL_NAME);
      channelRef.current = ch;
      ch.onmessage = (event) => {
        if (event.data?.type === "STATE_UPDATE" && event.data?.payload) {
          skipBroadcastRef.current = true;
          setState(event.data.payload as DemoStoreState);
        }
      };
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key === DEMO_STORAGE_KEY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue) as DemoStoreState;
          skipBroadcastRef.current = true;
          setState(parsed);
        } catch {
          // ignore malformed external writes
        }
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("storage", onStorage);
      channelRef.current?.close();
    };
  }, [backendMode]);

  useEffect(() => {
    if (!hydrated || backendMode === "supabase") return;
    safeWriteStorage(state);
    if (skipBroadcastRef.current) {
      skipBroadcastRef.current = false;
      return;
    }
    channelRef.current?.postMessage({ type: "STATE_UPDATE", payload: state });
  }, [state, hydrated, backendMode]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.dataset.reducedMotion = state.settings.reducedMotion ? "true" : "false";
  }, [state.settings.reducedMotion]);

  // 1-second local tick derived from server-authoritative lastStartedAt timestamp
  useEffect(() => {
    const interval = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  // Auto-trigger server-side expiration check when a running timer reaches zero (Supabase mode)
  useEffect(() => {
    if (!hydrated || backendMode !== "supabase") return;
    const serverNow = nowTick + serverClockOffsetMs;
    const roundIds: RoundId[] = [1, 2, 3];
    for (const id of roundIds) {
      const t = state.timers[id];
      if (t.status === "running" && t.endsAt && serverNow >= t.endsAt) {
        const key = `${id}:${t.endsAt}`;
        if (!expirySyncFiredRef.current.has(key)) {
          expirySyncFiredRef.current.add(key);
          // Jitter prevents 200 concurrent clients from slamming /api/competition/state simultaneously
          window.setTimeout(() => void refreshFromServer(), 200 + Math.random() * 900);
        }
      }
    }
  }, [nowTick, serverClockOffsetMs, hydrated, backendMode, state.timers, refreshFromServer]);

  // Auto-complete timer locally in preview mode
  useEffect(() => {
    if (!hydrated || backendMode === "supabase") return;
    const roundIds: RoundId[] = [1, 2, 3];
    const expired = roundIds.filter((id) => {
      const t = state.timers[id];
      if (t.status !== "running" || t.lastStartedAt === null) return false;
      return t.remainingSeconds - Math.floor((nowTick - t.lastStartedAt) / 1000) <= 0;
    });
    if (expired.length === 0) return;

    setState((prev) => {
      const nextTimers = { ...prev.timers };
      const newLogs = [...prev.activities];
      for (const id of expired) {
        nextTimers[id] = {
          ...nextTimers[id],
          remainingSeconds: 0,
          status: "completed",
          lastStartedAt: null,
          updatedAt: new Date().toISOString(),
        };
        newLogs.unshift({
          id: createId("ACT"),
          category: "timer",
          actor: "Crystal Timer",
          actorRole: "system",
          roundId: id,
          message: `Round ${id} countdown completed.`,
          timestamp: new Date().toISOString(),
        });
      }
      return { ...prev, timers: nextTimers, activities: newLogs.slice(0, 80) };
    });
  }, [nowTick, hydrated, backendMode, state.timers]);

  const appendActivity = (
    prev: DemoStoreState,
    category: ActivityCategory,
    actor: string,
    actorRole: "participant" | "admin" | "system",
    message: string,
    opts?: { teamId?: string; roundId?: RoundId }
  ) =>
    [
      {
        id: createId("ACT"),
        category,
        actor,
        actorRole,
        message,
        teamId: opts?.teamId,
        roundId: opts?.roundId,
        timestamp: new Date().toISOString(),
      },
      ...prev.activities,
    ].slice(0, 80);

  const getServerNowMs = useCallback(
    () => nowTick + serverClockOffsetMs,
    [nowTick, serverClockOffsetMs]
  );

  const getRemainingSeconds = useCallback(
    (roundId: RoundId) => {
      const t: RoundTimer = state.timers[roundId];
      if (!t) return 0;
      if (t.status === "running") {
        if (t.endsAt) {
          return Math.max(0, Math.ceil((t.endsAt - (nowTick + serverClockOffsetMs)) / 1000));
        }
        if (t.lastStartedAt !== null) {
          const elapsed = Math.floor(Math.max(0, nowTick + serverClockOffsetMs - t.lastStartedAt) / 1000);
          return Math.max(0, t.remainingSeconds - elapsed);
        }
      }
      return Math.max(0, t.remainingSeconds);
    },
    [state.timers, nowTick, serverClockOffsetMs]
  );

  const currentTeam = useMemo(() => {
    if (state.session.role !== "participant" || !state.session.teamId) return null;
    return state.teams.find((t) => t.id === state.session.teamId) ?? null;
  }, [state.session, state.teams]);

  const currentAdmin = useMemo(() => {
    if (state.session.role !== "admin" || !state.session.adminUsername) return null;
    return state.admins.find((a) => a.username === state.session.adminUsername) ?? null;
  }, [state.session, state.admins]);

  // ========== AUTH ==========

  const loginParticipant = useCallback(
    (email: string) => {
      const normalized = email.trim().toLowerCase();
      const matched = state.teams.find((t) => t.email.toLowerCase() === normalized);
      if (!matched) {
        return {
          ok: false,
          error: "No team found with that email address. Please register your team first.",
        };
      }
      if (matched.registrationStatus === "disabled") {
        return { ok: false, error: "This team's participation is currently disabled by admin." };
      }
      const nowIso = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        teams: prev.teams.map((t) =>
          t.id === matched.id ? { ...t, loginStatus: "online", lastActiveAt: nowIso } : t
        ),
        session: { role: "participant", teamId: matched.id, adminUsername: null },
        activities: appendActivity(
          prev,
          "auth",
          matched.name,
          "participant",
          `Team ${matched.teamCode ?? matched.id} signed into the Participant Portal.`,
          { teamId: matched.id }
        ),
      }));
      pushToast({ title: `Welcome, ${matched.name}`, description: "Signed into Participant Portal.", tone: "gold" });
      return { ok: true, team: matched };
    },
    [state.teams, pushToast]
  );

  const loginParticipantAsync = useCallback(
    async (email: string, password: string) => {
      if (backendMode !== "supabase") {
        return loginParticipant(email);
      }
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) return { ok: false, error: data.error || "Sign in failed." };
      await refreshFromServer();
      pushToast({
        title: `Welcome, ${data.team?.name ?? "Team"}`,
        description: "Authenticated securely with Supabase.",
        tone: "gold",
      });
      return { ok: true };
    },
    [backendMode, loginParticipant, refreshFromServer, pushToast]
  );

  const registerTeam = useCallback(
    (payload: RegisterTeamPayload) => {
      const id = payload.id.trim().toUpperCase();
      const email = payload.email.trim().toLowerCase();
      if (state.teams.some((t) => t.id.toUpperCase() === id || t.teamCode?.toUpperCase() === id)) {
        return { ok: false, error: `Team ID ${id} is already registered.` };
      }
      if (state.teams.some((t) => t.email.toLowerCase() === email)) {
        return { ok: false, error: "This Team Email ID is already registered." };
      }
      const nowIso = new Date().toISOString();
      const newTeam: Team = {
        id,
        teamCode: id,
        name: payload.name.trim(),
        leaderName: payload.leaderName.trim(),
        member2Name: payload.member2Name.trim(),
        member3Name: payload.member3Name.trim(),
        college: payload.college.trim(),
        email,
        registrationStatus: "active",
        loginStatus: "online",
        registeredAt: nowIso,
        lastActiveAt: nowIso,
        roundProgress: { 1: "eligible", 2: "locked", 3: "locked" },
        unlockSeen: { 2: false, 3: false },
      };
      setState((prev) => ({
        ...prev,
        teams: [newTeam, ...prev.teams],
        session: { role: "participant", teamId: newTeam.id, adminUsername: null },
        activities: appendActivity(
          prev,
          "registration",
          newTeam.name,
          "participant",
          `Registered new 3-member team ${newTeam.id} from ${newTeam.college}.`,
          { teamId: newTeam.id }
        ),
      }));
      return { ok: true, team: newTeam };
    },
    [state.teams]
  );

  const registerTeamAsync = useCallback(
    async (payload: RegisterTeamPayload) => {
      if (backendMode !== "supabase") {
        return registerTeam(payload);
      }
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teamCode: payload.id,
          name: payload.name,
          leaderName: payload.leaderName,
          member2Name: payload.member2Name,
          member3Name: payload.member3Name,
          college: payload.college,
          email: payload.email,
          password: payload.password ?? "",
          confirmPassword: payload.confirmPassword ?? "",
        }),
      });
      const data = await res.json();
      if (!res.ok) return { ok: false, error: data.error || "Registration failed." };
      if (data.requiresEmailConfirmation) {
        return { ok: true, requiresEmailConfirmation: true };
      }
      await refreshFromServer();
      return {
        ok: true,
        team: {
          id: String(data.team.team_code),
          teamCode: String(data.team.team_code),
          name: String(data.team.name),
          leaderName: String(data.team.leader_name),
          member2Name: String(data.team.member_2_name),
          member3Name: String(data.team.member_3_name),
          college: String(data.team.college),
          email: String(data.team.email),
          registrationStatus: "active" as const,
          loginStatus: "online" as const,
          registeredAt: new Date().toISOString(),
          lastActiveAt: new Date().toISOString(),
          roundProgress: { 1: "eligible" as const, 2: "locked" as const, 3: "locked" as const },
          unlockSeen: { 2: false, 3: false },
        },
      };
    },
    [backendMode, registerTeam, refreshFromServer]
  );

  const loginAdmin = useCallback(
    (username: string) => {
      const normalized = username.trim().toLowerCase();
      const matched = state.admins.find((a) => a.username === normalized);
      if (!matched) {
        return {
          ok: false,
          error: "Unrecognized administrator username.",
        };
      }
      const nowIso = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        admins: prev.admins.map((a) =>
          a.username === matched.username ? { ...a, lastLoginAt: nowIso } : a
        ),
        session: { role: "admin", teamId: null, adminUsername: matched.username },
        activities: appendActivity(
          prev,
          "auth",
          matched.displayName,
          "admin",
          `${matched.displayName} (@${matched.username}) entered the Admin Portal.`
        ),
      }));
      pushToast({
        title: `Welcome, ${matched.displayName}`,
        description: "Admin Portal ready.",
        tone: "gold",
      });
      return { ok: true, admin: matched };
    },
    [state.admins, pushToast]
  );

  const loginAdminAsync = useCallback(
    async (username: string, password: string) => {
      if (backendMode !== "supabase") {
        return loginAdmin(username);
      }
      const res = await fetch("/api/auth/admin-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim().toLowerCase(), password }),
      });
      const data = await res.json();
      if (!res.ok) return { ok: false, error: data.error || "Administrator login failed." };
      await refreshFromServer();
      pushToast({
        title: `Welcome, ${data.admin?.displayName ?? username}`,
        description: data.admin?.mustChangePassword
          ? "Please rotate your independent password in Admin Management."
          : "Curator Admin Portal authenticated.",
        tone: "gold",
      });
      return { ok: true, mustChangePassword: Boolean(data.admin?.mustChangePassword) };
    },
    [backendMode, loginAdmin, refreshFromServer, pushToast]
  );

  const markAdminPasswordChanged = useCallback(
    (username: AdminAccount["username"]) => {
      const nowIso = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        admins: prev.admins.map((a) =>
          a.username === username ? { ...a, passwordChanged: true, passwordUpdatedAt: nowIso } : a
        ),
        activities: appendActivity(
          prev,
          "admin",
          username,
          "admin",
          `Updated independent password status for @${username}.`
        ),
      }));
      pushToast({
        title: "Password status updated",
        description: `Credential update recorded for @${username}.`,
        tone: "gold",
      });
    },
    [pushToast]
  );

  const changeAdminOwnPasswordAsync = useCallback(
    async (
      username: AdminAccount["username"],
      currentPassword: string,
      newPassword: string,
      confirmPassword: string
    ) => {
      if (backendMode !== "supabase") {
        markAdminPasswordChanged(username);
        return { ok: true };
      }
      const res = await fetch("/api/auth/admin-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      const data = await res.json();
      if (!res.ok) return { ok: false, error: data.error || "Password update failed." };
      await refreshFromServer();
      pushToast({
        title: "Password rotated",
        description: "Your independent password has been updated securely.",
        tone: "gold",
      });
      return { ok: true };
    },
    [backendMode, markAdminPasswordChanged, refreshFromServer, pushToast]
  );

  const logout = useCallback(() => {
    setState((prev) => {
      let nextTeams = prev.teams;
      let actor = "Guest";
      let role: "participant" | "admin" = "participant";
      if (prev.session.role === "participant" && prev.session.teamId) {
        const team = prev.teams.find((t) => t.id === prev.session.teamId);
        actor = team?.name ?? prev.session.teamId;
        nextTeams = prev.teams.map((t) =>
          t.id === prev.session.teamId ? { ...t, loginStatus: "offline" } : t
        );
      } else if (prev.session.role === "admin" && prev.session.adminUsername) {
        const admin = prev.admins.find((a) => a.username === prev.session.adminUsername);
        actor = admin?.displayName ?? prev.session.adminUsername;
        role = "admin";
      }
      return {
        ...prev,
        teams: nextTeams,
        session: { role: "guest", teamId: null, adminUsername: null },
        activities: appendActivity(prev, "auth", actor, role, `${actor} signed out.`),
      };
    });
    pushToast({ title: "Signed out", description: "Returned to login portal.", tone: "purple" });
  }, [pushToast]);

  const logoutAsync = useCallback(async () => {
    if (backendMode === "supabase") {
      await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
      await refreshFromServer();
      pushToast({ title: "Signed out", description: "Session ended securely.", tone: "purple" });
      return;
    }
    logout();
  }, [backendMode, logout, refreshFromServer, pushToast]);

  // ========== TEAM MANAGEMENT ==========

  const toggleTeamParticipation = useCallback(
    (teamId: string, enable: boolean) => {
      if (backendMode === "supabase") {
        void fetch("/api/admin/teams", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ teamId, registrationStatus: enable ? "active" : "disabled" }),
        })
          .then(async (res) => {
            if (!res.ok) {
              const err = await res.json().catch(() => ({}));
              pushToast({ title: "Update failed", description: err.error, tone: "alert" });
              return;
            }
            await refreshFromServer();
            pushToast({
              title: enable ? "Participation enabled" : "Participation disabled",
              tone: enable ? "gold" : "alert",
            });
          });
        return;
      }

      setState((prev) => {
        const team = prev.teams.find((t) => t.id === teamId);
        if (!team) return prev;
        return {
          ...prev,
          teams: prev.teams.map((t) =>
            t.id === teamId
              ? {
                  ...t,
                  registrationStatus: enable ? "active" : "disabled",
                  loginStatus: enable ? t.loginStatus : "offline",
                }
              : t
          ),
          activities: appendActivity(
            prev,
            "admin",
            prev.session.adminUsername ?? "Admin",
            "admin",
            `${enable ? "Enabled" : "Disabled"} participation for ${team.name} (${team.id}).`,
            { teamId }
          ),
        };
      });
      pushToast({
        title: enable ? "Participation enabled" : "Participation disabled",
        description: `Updated status for team ${teamId}.`,
        tone: enable ? "gold" : "alert",
      });
    },
    [backendMode, refreshFromServer, pushToast]
  );

  const markUnlockSeen = useCallback(
    (teamId: string, roundId: 2 | 3) => {
      if (backendMode === "supabase") {
        void fetch("/api/submissions/unlock-seen", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ roundId }),
        });
      }
      setState((prev) => ({
        ...prev,
        teams: prev.teams.map((t) =>
          t.id === teamId ? { ...t, unlockSeen: { ...t.unlockSeen, [roundId]: true } } : t
        ),
      }));
    },
    [backendMode]
  );

  // ========== ROUND MANAGEMENT ==========

  const updateRoundConfig = useCallback(
    (roundId: RoundId, patch: Partial<RoundConfig>, logMessage?: string) => {
      if (backendMode === "supabase") {
        void fetch("/api/admin/rounds", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            roundId,
            status: patch.status,
            enabled: patch.enabled,
            instructions: patch.instructions,
            deadlineAt: patch.deadlineIso === "" ? null : patch.deadlineIso,
          }),
        }).then(async (res) => {
          if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            pushToast({ title: "Round update failed", description: err.error, tone: "alert" });
            return;
          }
          await refreshFromServer();
          pushToast({ title: `Round ${roundId} updated`, description: logMessage, tone: "gold" });
        });
        return;
      }

      setState((prev) => ({
        ...prev,
        rounds: { ...prev.rounds, [roundId]: { ...prev.rounds[roundId], ...patch } },
        activities: appendActivity(
          prev,
          "round",
          prev.session.adminUsername ?? "Admin",
          "admin",
          logMessage ?? `Updated configuration for Round ${roundId}.`,
          { roundId }
        ),
      }));
      pushToast({ title: `Round ${roundId} updated`, description: logMessage, tone: "gold" });
    },
    [backendMode, refreshFromServer, pushToast]
  );

  const shortlistTeamForNextRound = useCallback(
    (teamId: string, completedRound: RoundId) => {
      if (backendMode === "supabase") {
        void fetch("/api/admin/shortlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ teamId, roundId: completedRound, decision: "shortlist" }),
        }).then(async (res) => {
          if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            pushToast({ title: "Shortlist failed", description: err.error, tone: "alert" });
            return;
          }
          await refreshFromServer();
          pushToast({
            title: completedRound < 3 ? `Unlocked Round ${completedRound + 1}` : "Finalist confirmed",
            tone: "gold",
          });
        });
        return;
      }

      setState((prev) => {
        const team = prev.teams.find((t) => t.id === teamId);
        if (!team) return prev;
        const nextRound = completedRound < 3 ? ((completedRound + 1) as 2 | 3) : null;
        const nextProgress = { ...team.roundProgress };
        const nextUnlockSeen = { ...team.unlockSeen };

        if (completedRound === 1) {
          nextProgress[1] = "shortlisted";
          if (nextProgress[2] === "locked" || nextProgress[2] === "rejected") {
            nextProgress[2] = "eligible";
            nextUnlockSeen[2] = false;
          }
        } else if (completedRound === 2) {
          nextProgress[2] = "shortlisted";
          if (nextProgress[3] === "locked" || nextProgress[3] === "rejected") {
            nextProgress[3] = "eligible";
            nextUnlockSeen[3] = false;
          }
        } else {
          nextProgress[3] = "finalist";
        }

        const nextSubs = prev.submissions.map((s) =>
          s.teamId === teamId && s.roundId === completedRound ? { ...s, status: "shortlisted" as const } : s
        );

        return {
          ...prev,
          teams: prev.teams.map((t) =>
            t.id === teamId ? { ...t, roundProgress: nextProgress, unlockSeen: nextUnlockSeen } : t
          ),
          submissions: nextSubs,
          activities: appendActivity(
            prev,
            "shortlist",
            prev.session.adminUsername ?? "Admin",
            "admin",
            nextRound
              ? `Shortlisted ${team.name} (${team.id}) — unlocked Round ${nextRound}.`
              : `Confirmed ${team.name} (${team.id}) as Finalist in Round 3.`,
            { teamId, roundId: nextRound ?? 3 }
          ),
        };
      });
      pushToast({
        title: completedRound < 3 ? `Unlocked Round ${completedRound + 1}` : "Finalist confirmed",
        description: `Team ${teamId} has been shortlisted.`,
        tone: "gold",
      });
    },
    [backendMode, refreshFromServer, pushToast]
  );

  const rejectTeamInRound = useCallback(
    (teamId: string, roundId: RoundId) => {
      if (backendMode === "supabase") {
        void fetch("/api/admin/shortlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ teamId, roundId, decision: "reject" }),
        }).then(async () => {
          await refreshFromServer();
          pushToast({ title: "Team marked rejected", tone: "alert" });
        });
        return;
      }

      setState((prev) => {
        const team = prev.teams.find((t) => t.id === teamId);
        if (!team) return prev;
        return {
          ...prev,
          teams: prev.teams.map((t) =>
            t.id === teamId ? { ...t, roundProgress: { ...t.roundProgress, [roundId]: "rejected" } } : t
          ),
          submissions: prev.submissions.map((s) =>
            s.teamId === teamId && s.roundId === roundId ? { ...s, status: "rejected" as const } : s
          ),
          activities: appendActivity(
            prev,
            "shortlist",
            prev.session.adminUsername ?? "Admin",
            "admin",
            `Marked ${team.name} (${team.id}) as not shortlisted for Round ${roundId}.`,
            { teamId, roundId }
          ),
        };
      });
      pushToast({ title: "Decision saved", description: `Team ${teamId} rejected in Round ${roundId}.`, tone: "alert" });
    },
    [backendMode, refreshFromServer, pushToast]
  );

  const revertTeamRoundDecision = useCallback(
    (teamId: string, roundId: RoundId) => {
      if (backendMode === "supabase") {
        void fetch("/api/admin/shortlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ teamId, roundId, decision: "revert" }),
        }).then(async () => {
          await refreshFromServer();
          pushToast({ title: "Returned to pending", tone: "purple" });
        });
        return;
      }

      setState((prev) => {
        const team = prev.teams.find((t) => t.id === teamId);
        if (!team) return prev;
        const hasSub = prev.submissions.some((s) => s.teamId === teamId && s.roundId === roundId);
        return {
          ...prev,
          teams: prev.teams.map((t) =>
            t.id === teamId
              ? { ...t, roundProgress: { ...t.roundProgress, [roundId]: hasSub ? "submitted" : "eligible" } }
              : t
          ),
          submissions: prev.submissions.map((s) =>
            s.teamId === teamId && s.roundId === roundId ? { ...s, status: "pending" as const } : s
          ),
          activities: appendActivity(
            prev,
            "shortlist",
            prev.session.adminUsername ?? "Admin",
            "admin",
            `Reset Round ${roundId} decision to pending review for ${team.name}.`,
            { teamId, roundId }
          ),
        };
      });
      pushToast({ title: "Returned to pending", tone: "purple" });
    },
    [backendMode, refreshFromServer, pushToast]
  );

  // ========== TIMER MANAGEMENT ==========

  const setTimerDuration = useCallback(
    (roundId: RoundId, durationSeconds: number) => {
      const clamped = Math.max(10, Math.min(24 * 3600, Math.round(durationSeconds)));
      if (backendMode === "supabase") {
        void fetch("/api/admin/timers", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ roundId, action: "set_duration", durationSeconds: clamped }),
        }).then(async () => {
          await refreshFromServer();
          pushToast({ title: `Round ${roundId} duration updated`, tone: "gold" });
        });
        return;
      }

      const nowIso = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        timers: {
          ...prev.timers,
          [roundId]: { roundId, durationSeconds: clamped, remainingSeconds: clamped, status: "waiting", lastStartedAt: null, updatedAt: nowIso },
        },
        activities: appendActivity(prev, "timer", prev.session.adminUsername ?? "Admin", "admin", `Set Round ${roundId} timer duration to ${Math.floor(clamped / 60)}m.`, { roundId }),
      }));
      pushToast({ title: `Round ${roundId} duration updated`, tone: "gold" });
    },
    [backendMode, refreshFromServer, pushToast]
  );

  const setTimerStatus = useCallback(
    (roundId: RoundId, status: TimerStatus) => {
      if (backendMode === "supabase") {
        const action =
          status === "running"
            ? state.timers[roundId].status === "paused"
              ? "resume"
              : "start"
            : status === "paused"
            ? "pause"
            : status === "waiting"
            ? "reset"
            : "stop";
        void fetch("/api/admin/timers", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ roundId, action }),
        }).then(async () => {
          await refreshFromServer();
          pushToast({ title: `Round ${roundId} Timer: ${status}`, tone: "gold" });
        });
        return;
      }

      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      setState((prev) => {
        const cur = prev.timers[roundId];
        let rem = cur.remainingSeconds;
        if (cur.status === "running" && cur.lastStartedAt !== null) {
          rem = Math.max(0, cur.remainingSeconds - Math.floor(Math.max(0, nowMs - cur.lastStartedAt) / 1000));
        }
        if (status === "running" && rem === 0) rem = cur.durationSeconds;
        return {
          ...prev,
          timers: {
            ...prev.timers,
            [roundId]: {
              ...cur,
              remainingSeconds: status === "completed" ? 0 : status === "waiting" ? cur.durationSeconds : rem,
              status,
              lastStartedAt: status === "running" ? nowMs : null,
              updatedAt: nowIso,
            },
          },
          settings: status === "running" ? { ...prev.settings, activeBroadcastRound: roundId } : prev.settings,
          activities: appendActivity(prev, "timer", prev.session.adminUsername ?? "Admin", "admin", `Set Round ${roundId} timer state to ${status.toUpperCase()}.`, { roundId }),
        };
      });
      pushToast({ title: `Round ${roundId} Timer: ${status}`, tone: status === "running" ? "gold" : "purple" });
    },
    [backendMode, state.timers, refreshFromServer, pushToast]
  );

  const resetTimer = useCallback(
    (roundId: RoundId) => {
      if (backendMode === "supabase") {
        void fetch("/api/admin/timers", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ roundId, action: "reset" }),
        }).then(async () => {
          await refreshFromServer();
          pushToast({ title: `Round ${roundId} timer reset`, tone: "purple" });
        });
        return;
      }

      const nowIso = new Date().toISOString();
      setState((prev) => {
        const cur = prev.timers[roundId];
        return {
          ...prev,
          timers: { ...prev.timers, [roundId]: { ...cur, remainingSeconds: cur.durationSeconds, status: "waiting", lastStartedAt: null, updatedAt: nowIso } },
          activities: appendActivity(prev, "timer", prev.session.adminUsername ?? "Admin", "admin", `Reset Round ${roundId} countdown timer.`, { roundId }),
        };
      });
      pushToast({ title: `Round ${roundId} timer reset`, tone: "purple" });
    },
    [backendMode, refreshFromServer, pushToast]
  );

  const setActiveBroadcastRound = useCallback(
    (roundId: RoundId) => {
      if (backendMode === "supabase") {
        void fetch("/api/admin/settings", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ activeBroadcastRound: roundId }),
        }).then(() => void refreshFromServer());
        return;
      }
      setState((prev) => ({ ...prev, settings: { ...prev.settings, activeBroadcastRound: roundId } }));
    },
    [backendMode, refreshFromServer]
  );

  // ========== SUBMISSIONS ==========

  const submitMeme = useCallback(
    (payload: {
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
    }) => {
      const newSub: MemeSubmission = {
        id: createId(`SUB-R${payload.roundId}`),
        teamId: payload.teamId,
        roundId: payload.roundId,
        questionId: payload.questionId ?? null,
        questionSlot: payload.questionSlot ?? null,
        title: payload.title.trim(),
        caption: payload.caption?.trim(),
        imageUrl: payload.imageUrl,
        fileName: payload.fileName,
        fileType: payload.fileType,
        fileSizeKb: payload.fileSizeKb,
        submittedAt: new Date().toISOString(),
        status: "pending",
      };
      setState((prev) => {
        const team = prev.teams.find((t) => t.id === payload.teamId);
        const filtered = prev.submissions.filter((s) =>
          payload.questionId
            ? !(s.teamId === payload.teamId && s.questionId === payload.questionId)
            : !(s.teamId === payload.teamId && s.roundId === payload.roundId && !s.questionId)
        );
        const qLabel = payload.questionSlot ? `Question ${payload.questionSlot} ` : "";
        return {
          ...prev,
          submissions: [newSub, ...filtered],
          teams: prev.teams.map((t) =>
            t.id === payload.teamId
              ? { ...t, lastActiveAt: new Date().toISOString(), roundProgress: { ...t.roundProgress, [payload.roundId]: "submitted" } }
              : t
          ),
          activities: appendActivity(
            prev,
            "submission",
            team?.name ?? payload.teamId,
            "participant",
            `Submitted Round ${payload.roundId} ${qLabel}meme “${newSub.title}”.`,
            { teamId: payload.teamId, roundId: payload.roundId }
          ),
        };
      });
      return newSub;
    },
    []
  );

  const submitMemeWithStorageAsync = useCallback(
    async (payload: {
      teamId: string;
      roundId: RoundId;
      questionId?: string | null;
      questionSlot?: number | null;
      title: string;
      caption?: string;
      file?: File | null;
      previewDataUrl: string;
      fileName: string;
      fileType: string;
      fileSizeKb: number;
    }) => {
      if (backendMode !== "supabase") {
        submitMeme({
          teamId: payload.teamId,
          roundId: payload.roundId,
          questionId: payload.questionId,
          questionSlot: payload.questionSlot,
          title: payload.title,
          caption: payload.caption,
          imageUrl: payload.previewDataUrl,
          fileName: payload.fileName,
          fileType: payload.fileType,
          fileSizeKb: payload.fileSizeKb,
        });
        return { ok: true };
      }

      const sb = createSupabaseBrowserClient();
      if (!sb) return { ok: false, error: "Supabase client unavailable." };
      const {
        data: { user },
      } = await sb.auth.getUser();
      if (!user) return { ok: false, error: "Please sign in before submitting." };
      if (!payload.file) {
        return { ok: false, error: "Please select an image file to upload to Supabase Storage." };
      }

      // Free-Plan optimization: compress client-side to WebP/JPEG before Storage upload
      const compressed = await compressMemeImage(payload.file);
      const ext = compressed.mimeType === "image/webp" ? "webp" : compressed.mimeType === "image/png" ? "png" : "jpg";
      const teamObj = state.teams.find((t) => t.id === payload.teamId);
      const teamCode = (teamObj?.teamCode || payload.teamId).toUpperCase();
      const folderSegment = payload.questionSlot
        ? `round-${payload.roundId}/q-${payload.questionSlot}`
        : `round-${payload.roundId}`;
      const storagePath = `${user.id}/${teamCode}/${folderSegment}/meme.${ext}`;

      const { error: uploadErr } = await sb.storage
        .from(MEME_STORAGE_BUCKET)
        .upload(storagePath, compressed.file, {
          contentType: compressed.mimeType,
          upsert: true,
          cacheControl: "3600",
        });

      if (uploadErr) {
        const msg = /quota|limit|exceed|size/i.test(uploadErr.message)
          ? `Storage quota or file limit reached: ${uploadErr.message}. Please notify an administrator — no existing submissions are removed automatically.`
          : uploadErr.message;
        return { ok: false, error: msg };
      }

      const res = await fetch("/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roundId: payload.roundId,
          ...(payload.questionId ? { questionId: payload.questionId } : {}),
          ...(payload.questionSlot ? { questionSlot: payload.questionSlot } : {}),
          title: payload.title,
          caption: payload.caption,
          fileName: compressed.file.name,
          mimeType: compressed.mimeType,
          fileSizeBytes: compressed.compressedBytes,
          storagePath,
        }),
      });
      const data = await res.json();
      if (!res.ok) return { ok: false, error: data.error || "Failed to record submission." };
      await refreshFromServer();
      return { ok: true, compression: compressed };
    },
    [backendMode, state.teams, submitMeme, refreshFromServer]
  );

  const updateSubmissionStatus = useCallback(
    (submissionId: string, status: SubmissionStatus) => {
      if (backendMode === "supabase") {
        void fetch("/api/admin/submissions", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ submissionId, status }),
        }).then(async () => {
          await refreshFromServer();
          pushToast({ title: `Submission ${status}`, tone: status === "rejected" ? "alert" : "gold" });
        });
        return;
      }

      setState((prev) => {
        const sub = prev.submissions.find((s) => s.id === submissionId);
        if (!sub) return prev;
        let nextTeams = prev.teams;
        if (status === "shortlisted") {
          nextTeams = prev.teams.map((t) => {
            if (t.id !== sub.teamId) return t;
            const nextProgress = { ...t.roundProgress };
            const nextSeen = { ...t.unlockSeen };
            if (sub.roundId === 1) {
              nextProgress[1] = "shortlisted";
              if (nextProgress[2] === "locked" || nextProgress[2] === "rejected") {
                nextProgress[2] = "eligible";
                nextSeen[2] = false;
              }
            } else if (sub.roundId === 2) {
              nextProgress[2] = "shortlisted";
              if (nextProgress[3] === "locked" || nextProgress[3] === "rejected") {
                nextProgress[3] = "eligible";
                nextSeen[3] = false;
              }
            } else {
              nextProgress[3] = "finalist";
            }
            return { ...t, roundProgress: nextProgress, unlockSeen: nextSeen };
          });
        } else if (status === "rejected") {
          nextTeams = prev.teams.map((t) =>
            t.id === sub.teamId
              ? { ...t, roundProgress: { ...t.roundProgress, [sub.roundId]: "rejected" } }
              : t
          );
        }
        return {
          ...prev,
          submissions: prev.submissions.map((s) => (s.id === submissionId ? { ...s, status } : s)),
          teams: nextTeams,
          activities: appendActivity(
            prev,
            "shortlist",
            prev.session.adminUsername ?? "Admin",
            "admin",
            `Updated submission “${sub.title}” status to ${status.toUpperCase()}.`,
            { teamId: sub.teamId, roundId: sub.roundId }
          ),
        };
      });
      pushToast({ title: `Submission ${status}`, tone: status === "rejected" ? "alert" : "gold" });
    },
    [backendMode, refreshFromServer, pushToast]
  );

  // ========== JUDGING & SCORING ==========

  const saveScore = useCallback(
    (payload: {
      submissionId: string;
      teamId: string;
      roundId: RoundId;
      creativity: number;
      humour: number;
      relevance: number;
      originality: number;
      comments: string;
      scoredBy: string;
    }) => {
      const clamp = (v: number) => Math.max(0, Math.min(25, Math.round(v)));
      const creativity = clamp(payload.creativity);
      const humour = clamp(payload.humour);
      const relevance = clamp(payload.relevance);
      const originality = clamp(payload.originality);
      const total = creativity + humour + relevance + originality;

      if (backendMode === "supabase") {
        void fetch("/api/admin/scores", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            submissionId: payload.submissionId,
            teamId: payload.teamId,
            roundId: payload.roundId,
            creativity,
            humour,
            relevance,
            originality,
            comments: payload.comments,
          }),
        }).then(async (res) => {
          if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            pushToast({ title: "Score save failed", description: err.error, tone: "alert" });
            return;
          }
          await refreshFromServer();
          pushToast({ title: `Score saved: ${total} / 100`, tone: "gold" });
        });
      }

      const entry: ScoreBreakdown = {
        ...payload,
        creativity,
        humour,
        relevance,
        originality,
        total,
        updatedAt: new Date().toISOString(),
      };
      setState((prev) => {
        const team = prev.teams.find((t) => t.id === payload.teamId);
        return {
          ...prev,
          scores: { ...prev.scores, [payload.submissionId]: entry },
          activities: appendActivity(
            prev,
            "judging",
            payload.scoredBy,
            "admin",
            `Saved Round ${payload.roundId} score ${total}/100 for ${team?.name ?? payload.teamId}.`,
            { teamId: payload.teamId, roundId: payload.roundId }
          ),
        };
      });
      if (backendMode !== "supabase") {
        pushToast({ title: `Score saved: ${total} / 100`, tone: "gold" });
      }
      return entry;
    },
    [backendMode, refreshFromServer, pushToast]
  );

  // ========== SETTINGS & RESULTS ==========

  const updateSettings = useCallback(
    (patch: Partial<CompetitionSettings>) => {
      if (
        backendMode === "supabase" &&
        (patch.resultsPublished !== undefined ||
          patch.announcementBanner !== undefined ||
          patch.activeBroadcastRound !== undefined ||
          patch.winnerTeamId !== undefined)
      ) {
        void fetch("/api/admin/settings", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            resultsPublished: patch.resultsPublished,
            announcementBanner: patch.announcementBanner,
            activeBroadcastRound: patch.activeBroadcastRound,
            winnerTeamId: patch.winnerTeamId,
          }),
        }).then(async () => {
          await refreshFromServer();
        });
      }
      setState((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
        activities:
          patch.resultsPublished !== undefined
            ? appendActivity(
                prev,
                "results",
                prev.session.adminUsername ?? "Admin",
                "admin",
                patch.resultsPublished
                  ? "Published official competition leaderboard results."
                  : "Hid competition leaderboard results from participants."
              )
            : prev.activities,
      }));
      if (patch.resultsPublished !== undefined) {
        pushToast({
          title: patch.resultsPublished ? "Results published" : "Results hidden",
          tone: "gold",
        });
      }
    },
    [backendMode, refreshFromServer, pushToast]
  );

  const declareWinner = useCallback(
    (teamId: string | null) => {
      if (backendMode === "supabase") {
        void fetch("/api/admin/settings", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ winnerTeamId: teamId, resultsPublished: true }),
        }).then(async () => {
          await refreshFromServer();
          pushToast({ title: "Grand Champion declared", tone: "gold" });
        });
        return;
      }

      setState((prev) => {
        const winner = teamId ? prev.teams.find((t) => t.id === teamId) : null;
        return {
          ...prev,
          teams: prev.teams.map((t) => {
            if (teamId && t.id === teamId) {
              return { ...t, roundProgress: { ...t.roundProgress, 3: "winner" } };
            }
            if (t.roundProgress[3] === "winner") {
              return { ...t, roundProgress: { ...t.roundProgress, 3: "finalist" } };
            }
            return t;
          }),
          settings: { ...prev.settings, winnerTeamId: teamId },
          activities: appendActivity(
            prev,
            "results",
            prev.session.adminUsername ?? "Admin",
            "admin",
            winner ? `Declared ${winner.name} (${winner.id}) Grand Champion!` : "Cleared champion declaration."
          ),
        };
      });
      if (teamId) pushToast({ title: "Grand Champion declared", tone: "gold" });
    },
    [backendMode, refreshFromServer, pushToast]
  );

  const startRoundAsync = useCallback(
    async (roundId: RoundId, durationSeconds?: number) => {
      if (backendMode !== "supabase") {
        return { ok: false, error: "Supabase connection is required to start a round." };
      }
      const res = await fetch("/api/admin/rounds", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roundId,
          action: "start_round",
          ...(durationSeconds ? { durationSeconds } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: data.error || `Unable to start Round ${roundId}.` };
      }
      expirySyncFiredRef.current.clear();
      await refreshFromServer();
      pushToast({
        title: `Round ${roundId} Started`,
        description: "Open to all registered teams with the official server countdown running.",
        tone: "gold",
      });
      return { ok: true };
    },
    [backendMode, refreshFromServer, pushToast]
  );

  const closeRoundAsync = useCallback(
    async (roundId: RoundId) => {
      if (backendMode !== "supabase") {
        return { ok: false, error: "Supabase connection is required to close a round." };
      }
      const res = await fetch("/api/admin/rounds", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roundId, action: "close_round" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: data.error || `Unable to close Round ${roundId}.` };
      }
      await refreshFromServer();
      pushToast({
        title: `Round ${roundId} Closed`,
        description: "New submissions are closed; all existing entries are preserved.",
        tone: "purple",
      });
      return { ok: true };
    },
    [backendMode, refreshFromServer, pushToast]
  );

  const saveRoundQuestionsAsync = useCallback(
    async (roundId: RoundId, action: "save_draft" | "publish", items: string[]) => {
      if (backendMode !== "supabase") {
        return { ok: false, error: "Supabase connection is required to manage round questions." };
      }
      const res = await fetch("/api/admin/questions", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roundId, action, items }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: data.error || "Unable to save questions." };
      }
      if (Array.isArray(data.questions)) {
        const mapped = (data.questions as Record<string, unknown>[]).map(mapQuestionRow);
        setState((prev) => ({ ...prev, questions: mapped }));
      } else {
        await refreshFromServer();
      }
      pushToast({
        title:
          action === "publish"
            ? `Round ${roundId} Questions Published`
            : `Round ${roundId} Draft Saved`,
        description:
          action === "publish"
            ? `Published ${items.length} ${roundId === 1 ? "themes" : "questions"} to eligible participants.`
            : "Saved privately as a draft in Supabase.",
        tone: "gold",
      });
      return { ok: true };
    },
    [backendMode, refreshFromServer, pushToast]
  );

  const clearLocalUploads = useCallback(() => {
    setState((prev) => ({
      ...prev,
      submissions: prev.submissions.filter((s) => !s.imageUrl.startsWith("data:")),
    }));
    pushToast({ title: "Local uploads cleared", tone: "purple" });
  }, [pushToast]);

  const resetDemoData = useCallback(() => {
    const fresh = createInitialDemoState();
    setState(fresh);
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(DEMO_STORAGE_KEY);
    }
    pushToast({ title: "State reset", tone: "gold" });
  }, [pushToast]);

  const value = useMemo<DemoStoreContextValue>(
    () => ({
      state,
      hydrated,
      backendMode,
      supabaseConnected: backendMode === "supabase",
      toasts,
      dismissToast,
      pushToast,
      refreshFromServer,
      currentTeam,
      currentAdmin,
      getRemainingSeconds,
      getServerNowMs,
      loginParticipant,
      loginParticipantAsync,
      registerTeam,
      registerTeamAsync,
      loginAdmin,
      loginAdminAsync,
      changeAdminOwnPasswordAsync,
      logout,
      logoutAsync,
      toggleTeamParticipation,
      markUnlockSeen,
      updateRoundConfig,
      startRoundAsync,
      closeRoundAsync,
      saveRoundQuestionsAsync,
      shortlistTeamForNextRound,
      rejectTeamInRound,
      revertTeamRoundDecision,
      setTimerDuration,
      setTimerStatus,
      resetTimer,
      setActiveBroadcastRound,
      submitMeme,
      submitMemeWithStorageAsync,
      updateSubmissionStatus,
      saveScore,
      updateSettings,
      declareWinner,
      markAdminPasswordChanged,
      clearLocalUploads,
      resetDemoData,
    }),
    [
      state,
      hydrated,
      backendMode,
      toasts,
      dismissToast,
      pushToast,
      refreshFromServer,
      currentTeam,
      currentAdmin,
      getRemainingSeconds,
      getServerNowMs,
      loginParticipant,
      loginParticipantAsync,
      registerTeam,
      registerTeamAsync,
      loginAdmin,
      loginAdminAsync,
      changeAdminOwnPasswordAsync,
      logout,
      logoutAsync,
      toggleTeamParticipation,
      markUnlockSeen,
      updateRoundConfig,
      startRoundAsync,
      closeRoundAsync,
      saveRoundQuestionsAsync,
      shortlistTeamForNextRound,
      rejectTeamInRound,
      revertTeamRoundDecision,
      setTimerDuration,
      setTimerStatus,
      resetTimer,
      setActiveBroadcastRound,
      submitMeme,
      submitMemeWithStorageAsync,
      updateSubmissionStatus,
      saveScore,
      updateSettings,
      declareWinner,
      markAdminPasswordChanged,
      clearLocalUploads,
      resetDemoData,
    ]
  );

  return <DemoStoreContext.Provider value={value}>{children}</DemoStoreContext.Provider>;
}

export function useDemoStore() {
  const ctx = useContext(DemoStoreContext);
  if (!ctx) throw new Error("useDemoStore must be used inside DemoStoreProvider");
  return ctx;
}
