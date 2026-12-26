import { NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/supabase/authGuard";
import { invalidateCachePrefix } from "@/lib/supabase/resilience";
import { firstZodError, settingsPatchSchema } from "@/lib/validation/schemas";

export async function PATCH(request: Request) {
  const auth = await requireAdminUser();
  if (auth.error || !auth.supabase || !auth.admin || !auth.user) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = settingsPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const patch: Record<string, unknown> = { updated_by: auth.user.id };
  if (parsed.data.resultsPublished !== undefined) {
    patch.results_published = parsed.data.resultsPublished;
  }
  if (parsed.data.winnerTeamId !== undefined) {
    patch.winner_team_id = parsed.data.winnerTeamId;
  }
  if (parsed.data.activeBroadcastRound !== undefined) {
    patch.active_broadcast_round = parsed.data.activeBroadcastRound;
  }
  if (parsed.data.announcementBanner !== undefined) {
    patch.announcement_banner = parsed.data.announcementBanner;
  }

  const { data: updated, error } = await auth.supabase
    .from("competition_settings")
    .update(patch)
    .eq("id", 1)
    .select("*")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  invalidateCachePrefix("public:");

  if (parsed.data.winnerTeamId !== undefined) {
    // Demote any previous winner back to finalist before assigning a new champion
    await auth.supabase
      .from("shortlists")
      .update({ status: "finalist", decided_by: auth.user.id, decided_at: new Date().toISOString() })
      .eq("round_id", 3)
      .eq("status", "winner");

    if (parsed.data.winnerTeamId) {
      await auth.supabase
        .from("shortlists")
        .update({ status: "winner", decided_by: auth.user.id, decided_at: new Date().toISOString() })
        .eq("team_id", parsed.data.winnerTeamId)
        .eq("round_id", 3);
    }
  }

  if (parsed.data.resultsPublished !== undefined || parsed.data.winnerTeamId !== undefined) {
    await auth.supabase.from("activity_logs").insert({
      category: "results",
      actor_name: auth.admin.display_name,
      actor_role: "admin",
      actor_user_id: auth.user.id,
      team_id: parsed.data.winnerTeamId ?? null,
      message: parsed.data.winnerTeamId
        ? "Declared official Grand Champion and updated standings."
        : parsed.data.resultsPublished
        ? "Published official competition leaderboard results."
        : "Hid official leaderboard results from participants.",
    });
  }

  return NextResponse.json({ ok: true, settings: updated });
}
