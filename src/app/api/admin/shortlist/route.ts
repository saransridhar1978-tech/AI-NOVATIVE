import { NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/supabase/authGuard";
import { firstZodError, shortlistSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  const auth = await requireAdminUser();
  if (auth.error || !auth.supabase || !auth.admin || !auth.user) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = shortlistSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const { teamId, roundId, decision } = parsed.data;

  if (decision === "shortlist") {
    const { error } = await auth.supabase.rpc("shortlist_team_for_next_round", {
      p_team_id: teamId,
      p_completed_round: roundId,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true, decision });
  }

  const nowIso = new Date().toISOString();
  if (decision === "reject") {
    const { error } = await auth.supabase
      .from("shortlists")
      .update({ status: "rejected", decided_by: auth.user.id, decided_at: nowIso })
      .eq("team_id", teamId)
      .eq("round_id", roundId);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    await auth.supabase
      .from("submissions")
      .update({ status: "rejected" })
      .eq("team_id", teamId)
      .eq("round_id", roundId);
  } else {
    const { data: hasSub } = await auth.supabase
      .from("submissions")
      .select("id")
      .eq("team_id", teamId)
      .eq("round_id", roundId)
      .maybeSingle();

    const { error } = await auth.supabase
      .from("shortlists")
      .update({
        status: hasSub ? "submitted" : "eligible",
        decided_by: auth.user.id,
        decided_at: nowIso,
      })
      .eq("team_id", teamId)
      .eq("round_id", roundId);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    await auth.supabase
      .from("submissions")
      .update({ status: "pending" })
      .eq("team_id", teamId)
      .eq("round_id", roundId);
  }

  await auth.supabase.from("activity_logs").insert({
    category: "shortlist",
    actor_name: auth.admin.display_name,
    actor_role: "admin",
    actor_user_id: auth.user.id,
    team_id: teamId,
    round_id: roundId,
    message:
      decision === "reject"
        ? `Marked team as not shortlisted in Round ${roundId}.`
        : `Reset team Round ${roundId} shortlist decision to pending review.`,
  });

  return NextResponse.json({ ok: true, decision });
}
