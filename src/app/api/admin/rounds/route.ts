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

  const { roundId, status, enabled, instructions, deadlineAt } = parsed.data;
  const patch: Record<string, unknown> = {};
  if (status !== undefined) patch.status = status;
  if (enabled !== undefined) patch.enabled = enabled;
  if (instructions !== undefined) patch.instructions = instructions;
  if (deadlineAt !== undefined) patch.deadline_at = deadlineAt;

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
