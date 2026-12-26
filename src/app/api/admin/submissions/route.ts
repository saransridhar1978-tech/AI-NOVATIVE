import { NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/supabase/authGuard";
import { firstZodError, submissionStatusSchema } from "@/lib/validation/schemas";

export async function PATCH(request: Request) {
  const auth = await requireAdminUser();
  if (auth.error || !auth.supabase || !auth.admin || !auth.user) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = submissionStatusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const { data: sub, error: fetchErr } = await auth.supabase
    .from("submissions")
    .select("id, team_id, round_id, title")
    .eq("id", parsed.data.submissionId)
    .single();

  if (fetchErr || !sub) {
    return NextResponse.json({ error: "Submission not found." }, { status: 404 });
  }

  if (parsed.data.status === "shortlisted") {
    const { error } = await auth.supabase.rpc("shortlist_team_for_next_round", {
      p_team_id: sub.team_id,
      p_completed_round: sub.round_id,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true, status: "shortlisted" });
  }

  const { error } = await auth.supabase
    .from("submissions")
    .update({ status: parsed.data.status })
    .eq("id", sub.id);

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  if (parsed.data.status === "rejected") {
    await auth.supabase
      .from("shortlists")
      .update({
        status: "rejected",
        decided_by: auth.user.id,
        decided_at: new Date().toISOString(),
      })
      .eq("team_id", sub.team_id)
      .eq("round_id", sub.round_id);
  }

  await auth.supabase.from("activity_logs").insert({
    category: "shortlist",
    actor_name: auth.admin.display_name,
    actor_role: "admin",
    actor_user_id: auth.user.id,
    team_id: sub.team_id,
    round_id: sub.round_id,
    message: `Updated submission “${sub.title}” status to ${parsed.data.status.toUpperCase()}.`,
  });

  return NextResponse.json({ ok: true, status: parsed.data.status });
}
