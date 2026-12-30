import { NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/supabase/authGuard";
import { invalidateCachePrefix } from "@/lib/supabase/resilience";
import { firstZodError, roundConfigPatchSchema } from "@/lib/validation/schemas";

export async function PATCH(request: Request) {
  const auth = await requireAdminUser();
  if (auth.error || !auth.supabase || !auth.admin || !auth.user) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = roundConfigPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const { roundId, action, durationSeconds, status, enabled, instructions, deadlineAt } =
    parsed.data;

  if (action === "start_round") {
    const { data, error } = await auth.supabase.rpc("start_round", {
      p_round_id: roundId,
      p_duration_seconds: durationSeconds ?? null,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    invalidateCachePrefix("public:");
    return NextResponse.json({ ok: true, action, result: data });
  }

  if (action === "close_round") {
    const { data, error } = await auth.supabase.rpc("close_round", {
      p_round_id: roundId,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    invalidateCachePrefix("public:");
    return NextResponse.json({ ok: true, action, result: data });
  }

  const patch: Record<string, unknown> = {};
  if (status !== undefined) patch.status = status;
  if (enabled !== undefined) patch.enabled = enabled;
  if (instructions !== undefined) patch.instructions = instructions;
  if (deadlineAt !== undefined) patch.deadline_at = deadlineAt;

  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ error: "No update fields provided." }, { status: 400 });
  }

  const { data, error } = await auth.supabase
    .from("rounds")
    .update(patch)
    .eq("id", roundId)
    .select("*")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  invalidateCachePrefix("public:");

  await auth.supabase.from("activity_logs").insert({
    category: "round",
    actor_name: auth.admin.display_name,
    actor_role: "admin",
    actor_user_id: auth.user.id,
    round_id: roundId,
    message: `Updated Round ${roundId} configuration (${Object.keys(patch).join(", ")}).`,
  });

  return NextResponse.json({ ok: true, round: data });
}
