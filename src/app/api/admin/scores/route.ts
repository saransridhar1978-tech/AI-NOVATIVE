import { NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/supabase/authGuard";
import { firstZodError, judgeScoreSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  const auth = await requireAdminUser();
  if (auth.error || !auth.supabase || !auth.admin || !auth.user) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = judgeScoreSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const input = parsed.data;
  const { data: saved, error } = await auth.supabase
    .from("judging_scores")
    .upsert(
      {
        submission_id: input.submissionId,
        team_id: input.teamId,
        round_id: input.roundId,
        creativity: input.creativity,
        humour: input.humour,
        relevance: input.relevance,
        originality: input.originality,
        comments: input.comments,
        scored_by: auth.user.id,
        scored_by_username: auth.admin.username,
      },
      { onConflict: "submission_id" }
    )
    .select("*")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  await auth.supabase.from("activity_logs").insert({
    category: "judging",
    actor_name: auth.admin.display_name,
    actor_role: "admin",
    actor_user_id: auth.user.id,
    team_id: input.teamId,
    round_id: input.roundId,
    message: `Recorded Round ${input.roundId} score ${saved.total}/100.`,
  });

  return NextResponse.json({ ok: true, score: saved });
}
