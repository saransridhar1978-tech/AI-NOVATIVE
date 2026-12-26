import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { MEME_STORAGE_BUCKET } from "@/lib/supabase/env";

const SIGNED_URL_TTL_SECONDS = 3600;

export async function GET(request: Request) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ mode: "preview", configured: false }, { status: 200 });
  }

  const url = new URL(request.url);
  const activityLimit = Math.min(120, Math.max(10, Number(url.searchParams.get("activityLimit")) || 60));

  // Public-safe metadata queries run in parallel
  const [roundsRes, timersRes, settingsRes, userRes] = await Promise.all([
    supabase.from("rounds").select("*").order("id", { ascending: true }),
    supabase.from("timers").select("*").order("round_id", { ascending: true }),
    supabase.from("competition_settings").select("*").eq("id", 1).maybeSingle(),
    supabase.auth.getUser(),
  ]);

  if (roundsRes.error || timersRes.error || settingsRes.error) {
    return NextResponse.json(
      {
        error:
          roundsRes.error?.message ||
          timersRes.error?.message ||
          settingsRes.error?.message ||
          "Failed to load competition state.",
      },
      { status: 500 }
    );
  }

  const user = userRes.data.user;
  if (!user) {
    return NextResponse.json({
      mode: "supabase",
      configured: true,
      role: "guest",
      rounds: roundsRes.data ?? [],
      timers: timersRes.data ?? [],
      settings: settingsRes.data,
    });
  }

  // Check if authenticated caller is one of the 3 fixed active administrators
  const { data: adminProfile } = await supabase
    .from("admins")
    .select("user_id, username, display_name, role, is_active, must_change_password, password_changed_at, last_login_at")
    .eq("user_id", user.id)
    .eq("is_active", true)
    .maybeSingle();

  if (adminProfile) {
    const [teamsRes, progressRes, subsRes, scoresRes, adminsRes, actsRes] = await Promise.all([
      supabase.from("teams").select("*").order("created_at", { ascending: false }).limit(250),
      supabase.from("shortlists").select("*"),
      supabase.from("submissions").select("*").order("submitted_at", { ascending: false }).limit(300),
      supabase.from("judging_scores").select("*"),
      supabase
        .from("admins")
        .select("user_id, username, display_name, role, is_active, must_change_password, password_changed_at, last_login_at")
        .order("username", { ascending: true }),
      supabase
        .from("activity_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(activityLimit),
    ]);

    const rawSubs = subsRes.data ?? [];
    const paths = rawSubs.map((s) => s.storage_path).filter(Boolean);
    const signedMap = new Map<string, string>();
    if (paths.length > 0) {
      const { data: signed } = await supabase.storage
        .from(MEME_STORAGE_BUCKET)
        .createSignedUrls(paths, SIGNED_URL_TTL_SECONDS);
      signed?.forEach((entry) => {
        if (entry.path && entry.signedUrl) signedMap.set(entry.path, entry.signedUrl);
      });
    }

    return NextResponse.json({
      mode: "supabase",
      configured: true,
      role: "admin",
      currentAdmin: adminProfile,
      rounds: roundsRes.data ?? [],
      timers: timersRes.data ?? [],
      settings: settingsRes.data,
      teams: teamsRes.data ?? [],
      progress: progressRes.data ?? [],
      submissions: rawSubs.map((s) => ({ ...s, signed_url: signedMap.get(s.storage_path) ?? null })),
      scores: scoresRes.data ?? [],
      admins: adminsRes.data ?? [],
      activities: actsRes.data ?? [],
    });
  }

  // Participant scope — RLS guarantees strictly this team's own records
  const { data: team } = await supabase
    .from("teams")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!team) {
    return NextResponse.json({
      mode: "supabase",
      configured: true,
      role: "guest",
      rounds: roundsRes.data ?? [],
      timers: timersRes.data ?? [],
      settings: settingsRes.data,
    });
  }

  const [progressRes, subsRes, scoresRes, lbRes] = await Promise.all([
    supabase.from("shortlists").select("*").eq("team_id", team.id),
    supabase
      .from("submissions")
      .select("*")
      .eq("team_id", team.id)
      .order("round_id", { ascending: true }),
    supabase.from("judging_scores").select("*").eq("team_id", team.id),
    settingsRes.data?.results_published
      ? supabase.from("leaderboard").select("*").eq("is_published", true).order("total_score", { ascending: false })
      : Promise.resolve({ data: [], error: null }),
  ]);

  const rawSubs = subsRes.data ?? [];
  const paths = rawSubs.map((s) => s.storage_path).filter(Boolean);
  const signedMap = new Map<string, string>();
  if (paths.length > 0) {
    const { data: signed } = await supabase.storage
      .from(MEME_STORAGE_BUCKET)
      .createSignedUrls(paths, SIGNED_URL_TTL_SECONDS);
    signed?.forEach((entry) => {
      if (entry.path && entry.signedUrl) signedMap.set(entry.path, entry.signedUrl);
    });
  }

  return NextResponse.json({
    mode: "supabase",
    configured: true,
    role: "participant",
    currentTeam: team,
    rounds: roundsRes.data ?? [],
    timers: timersRes.data ?? [],
    settings: settingsRes.data,
    progress: progressRes.data ?? [],
    submissions: rawSubs.map((s) => ({ ...s, signed_url: signedMap.get(s.storage_path) ?? null })),
    scores: scoresRes.data ?? [],
    leaderboard: lbRes.data ?? [],
  });
}
