import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { MEME_STORAGE_BUCKET } from "@/lib/supabase/env";
import {
  getCachedSignedUrl,
  getCachedValue,
  setCachedSignedUrl,
  setCachedValue,
  withTransientRetry,
} from "@/lib/supabase/resilience";
import { syncExpiredRoundsIfNeeded, type TimerRowLike } from "@/lib/supabase/serverTimerSync";

const SIGNED_URL_TTL_SECONDS = 3600; // 1 hour TTL
const SIGNED_URL_CACHE_MS = 45 * 60_000; // Refresh cache 15m before expiry
const PUBLIC_CACHE_MS = 5_000; // 5s collapse window for 200 concurrent burst readers

const ROUND_COLS =
  "id, code, title, subtitle, theme_description, artwork_path, artwork_caption, status, enabled, instructions, deadline_at, max_file_size_mb";
const TIMER_COLS =
  "round_id, duration_seconds, remaining_seconds, status, started_at, last_started_at, ends_at, updated_at";
const SETTINGS_COLS =
  "id, results_published, winner_team_id, active_broadcast_round, announcement_banner, platform_tagline, reduced_motion_default, particles_default";
const ADMIN_COLS =
  "user_id, username, display_name, role, is_active, must_change_password, password_changed_at, last_login_at";
const TEAM_COLS =
  "id, user_id, team_code, name, leader_name, member_2_name, member_3_name, college, email, registration_status, login_status, last_active_at, created_at";
const SHORTLIST_COLS = "team_id, round_id, status, unlock_seen";
const SUB_COLS =
  "id, team_id, round_id, question_id, question_slot, title, caption, storage_path, file_name, mime_type, file_size_bytes, status, submitted_at";
const SCORE_COLS =
  "submission_id, team_id, round_id, creativity, humour, relevance, originality, total, comments, scored_by_username, updated_at";
const ACTIVITY_COLS =
  "id, category, actor_name, actor_role, team_id, round_id, message, created_at";
const LB_COLS =
  "team_id, team_code, team_name, college, round_1_score, round_2_score, round_3_score, total_score, final_status, is_published";
const QUESTION_COLS =
  "id, round_id, slot_number, prompt_text, status, created_by_username, updated_by_username, published_at, updated_at";

interface PublicMetadata {
  rounds: unknown[];
  timers: unknown[];
  settings: Record<string, unknown> | null;
}

// Singleflight guard prevents 200 concurrent cache-misses from issuing 200 parallel DB reads
let publicMetaInFlight: Promise<PublicMetadata> | null = null;

async function resolveSignedUrlsBatched(
  supabase: NonNullable<Awaited<ReturnType<typeof createSupabaseServerClient>>>,
  paths: string[]
): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  const missing: string[] = [];

  for (const p of paths) {
    if (!p) continue;
    const hit = getCachedSignedUrl(p);
    if (hit) result.set(p, hit);
    else missing.push(p);
  }

  if (missing.length > 0) {
    const { data: signed } = await withTransientRetry(async () => {
      const res = await supabase.storage
        .from(MEME_STORAGE_BUCKET)
        .createSignedUrls(missing, SIGNED_URL_TTL_SECONDS);
      if (res.error) throw res.error;
      return res;
    });
    signed?.forEach((entry) => {
      if (entry.path && entry.signedUrl) {
        setCachedSignedUrl(entry.path, entry.signedUrl, SIGNED_URL_CACHE_MS);
        result.set(entry.path, entry.signedUrl);
      }
    });
  }

  return result;
}

export async function GET(request: Request) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { mode: "preview", configured: false },
      { headers: { "Cache-Control": "public, max-age=5" } }
    );
  }

  const url = new URL(request.url);
  const activityLimit = Math.min(100, Math.max(10, Number(url.searchParams.get("activityLimit")) || 60));
  const subPageSize = Math.min(500, Math.max(10, Number(url.searchParams.get("subLimit")) || 200));
  const teamLimit = Math.min(300, Math.max(20, Number(url.searchParams.get("teamLimit")) || 200));

  // Fast local JWT verification (getClaims avoids GoTrue Auth server RTT on read paths)
  const [cachedPublic, claimsRes] = await Promise.all([
    Promise.resolve(getCachedValue<PublicMetadata>("public:competition_meta")),
    supabase.auth.getClaims(),
  ]);

  let meta: PublicMetadata;
  if (cachedPublic) {
    const expiredNow = await syncExpiredRoundsIfNeeded(cachedPublic.timers as TimerRowLike[]);
    if (!expiredNow) {
      meta = cachedPublic;
    } else {
      const [roundsRes, timersRes, settingsRes] = await Promise.all([
        supabase.from("rounds").select(ROUND_COLS).order("id", { ascending: true }),
        supabase.from("timers").select(TIMER_COLS).order("round_id", { ascending: true }),
        supabase.from("competition_settings").select(SETTINGS_COLS).eq("id", 1).maybeSingle(),
      ]);
      meta = {
        rounds: roundsRes.data ?? cachedPublic.rounds,
        timers: timersRes.data ?? cachedPublic.timers,
        settings: (settingsRes.data as Record<string, unknown> | null) ?? cachedPublic.settings,
      };
      setCachedValue("public:competition_meta", meta, PUBLIC_CACHE_MS);
    }
  } else {
    try {
      if (!publicMetaInFlight) {
        publicMetaInFlight = (async () => {
          const [roundsRes, timersRes, settingsRes] = await Promise.all([
            supabase.from("rounds").select(ROUND_COLS).order("id", { ascending: true }),
            supabase.from("timers").select(TIMER_COLS).order("round_id", { ascending: true }),
            supabase.from("competition_settings").select(SETTINGS_COLS).eq("id", 1).maybeSingle(),
          ]);
          if (roundsRes.error || timersRes.error || settingsRes.error) {
            throw new Error(
              roundsRes.error?.message ||
                timersRes.error?.message ||
                settingsRes.error?.message ||
                "Failed to load competition state."
            );
          }
          let roundsData = roundsRes.data ?? [];
          let timersData = timersRes.data ?? [];
          const closedExpired = await syncExpiredRoundsIfNeeded(timersData as TimerRowLike[]);
          if (closedExpired) {
            const [rFresh, tFresh] = await Promise.all([
              supabase.from("rounds").select(ROUND_COLS).order("id", { ascending: true }),
              supabase.from("timers").select(TIMER_COLS).order("round_id", { ascending: true }),
            ]);
            if (rFresh.data) roundsData = rFresh.data;
            if (tFresh.data) timersData = tFresh.data;
          }
          const built: PublicMetadata = {
            rounds: roundsData,
            timers: timersData,
            settings: (settingsRes.data as Record<string, unknown> | null) ?? null,
          };
          setCachedValue("public:competition_meta", built, PUBLIC_CACHE_MS);
          return built;
        })().finally(() => {
          publicMetaInFlight = null;
        });
      }
      meta = await publicMetaInFlight;
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Failed to load competition state." },
        { status: 503 }
      );
    }
  }

  const serverTime = new Date().toISOString();

  const userId = claimsRes.data?.claims?.sub ? String(claimsRes.data.claims.sub) : null;
  if (!userId) {
    return NextResponse.json(
      {
        mode: "supabase",
        configured: true,
        role: "guest",
        serverTime,
        ...meta,
      },
      { headers: { "Cache-Control": "public, max-age=5, stale-while-revalidate=10" } }
    );
  }

  // Check if authenticated caller is one of the 3 fixed active admins (uses partial index)
  const { data: adminProfile } = await supabase
    .from("admins")
    .select(ADMIN_COLS)
    .eq("user_id", userId)
    .eq("is_active", true)
    .maybeSingle();

  if (adminProfile) {
    const [teamsRes, shortlistsRes, subsRes, scoresRes, adminsRes, actsRes, questionsRes] =
      await Promise.all([
        supabase.from("teams").select(TEAM_COLS).order("created_at", { ascending: false }).limit(teamLimit),
        supabase.from("shortlists").select(SHORTLIST_COLS),
        supabase.from("submissions").select(SUB_COLS).order("submitted_at", { ascending: false }).limit(subPageSize),
        supabase.from("judging_scores").select(SCORE_COLS),
        supabase.from("admins").select(ADMIN_COLS).order("username", { ascending: true }),
        supabase.from("activity_logs").select(ACTIVITY_COLS).order("created_at", { ascending: false }).limit(activityLimit),
        supabase
          .from("round_questions")
          .select(QUESTION_COLS)
          .order("round_id", { ascending: true })
          .order("status", { ascending: true })
          .order("slot_number", { ascending: true }),
      ]);

    const rawSubs = subsRes.data ?? [];
    const signedMap = await resolveSignedUrlsBatched(
      supabase,
      rawSubs.map((s) => String(s.storage_path ?? ""))
    );

    return NextResponse.json(
      {
        mode: "supabase",
        configured: true,
        role: "admin",
        serverTime,
        currentAdmin: adminProfile,
        ...meta,
        teams: teamsRes.data ?? [],
        progress: shortlistsRes.data ?? [],
        questions: questionsRes.data ?? [],
        submissions: rawSubs.map((s) => ({
          ...s,
          signed_url: signedMap.get(String(s.storage_path)) ?? null,
        })),
        scores: scoresRes.data ?? [],
        admins: adminsRes.data ?? [],
        activities: actsRes.data ?? [],
      },
      { headers: { "Cache-Control": "private, max-age=2" } }
    );
  }

  // Participant scope — RLS guarantees strictly this team's own rows
  const { data: team } = await supabase
    .from("teams")
    .select(TEAM_COLS)
    .eq("user_id", userId)
    .maybeSingle();

  if (!team) {
    return NextResponse.json(
      { mode: "supabase", configured: true, role: "guest", serverTime, ...meta },
      { headers: { "Cache-Control": "private, max-age=5" } }
    );
  }

  const published = Boolean(meta.settings?.results_published);
  const [shortlistsRes, subsRes, scoresRes, lbRes, questionsRes] = await Promise.all([
    supabase.from("shortlists").select(SHORTLIST_COLS).eq("team_id", team.id),
    supabase.from("submissions").select(SUB_COLS).eq("team_id", team.id).order("round_id", { ascending: true }),
    published
      ? supabase.from("judging_scores").select(SCORE_COLS).eq("team_id", team.id)
      : Promise.resolve({ data: [], error: null }),
    published
      ? supabase.from("leaderboard").select(LB_COLS).eq("is_published", true).order("total_score", { ascending: false }).limit(50)
      : Promise.resolve({ data: [], error: null }),
    supabase
      .from("round_questions")
      .select(QUESTION_COLS)
      .eq("status", "published")
      .order("round_id", { ascending: true })
      .order("slot_number", { ascending: true }),
  ]);

  const rawSubs = subsRes.data ?? [];
  const signedMap = await resolveSignedUrlsBatched(
    supabase,
    rawSubs.map((s) => String(s.storage_path ?? ""))
  );

  return NextResponse.json(
    {
      mode: "supabase",
      configured: true,
      role: "participant",
      serverTime,
      currentTeam: team,
      ...meta,
      progress: shortlistsRes.data ?? [],
      questions: questionsRes.data ?? [],
      submissions: rawSubs.map((s) => ({
        ...s,
        signed_url: signedMap.get(String(s.storage_path)) ?? null,
      })),
      scores: scoresRes.data ?? [],
      leaderboard: lbRes.data ?? [],
    },
    { headers: { "Cache-Control": "private, max-age=3" } }
  );
}
