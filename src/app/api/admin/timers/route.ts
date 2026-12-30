import { NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/supabase/authGuard";
import { invalidateCachePrefix } from "@/lib/supabase/resilience";
import { firstZodError, timerUpdateSchema } from "@/lib/validation/schemas";

export async function PATCH(request: Request) {
  const auth = await requireAdminUser();
  if (auth.error || !auth.supabase || !auth.admin || !auth.user) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = timerUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const { roundId, action, durationSeconds } = parsed.data;
  const { data: current, error: fetchErr } = await auth.supabase
    .from("timers")
    .select("*")
    .eq("round_id", roundId)
    .single();

  if (fetchErr || !current) {
    return NextResponse.json({ error: "Timer not found." }, { status: 404 });
  }

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  let liveRemaining = current.remaining_seconds;
  if (current.status === "running" && current.ends_at) {
    liveRemaining = Math.max(0, Math.ceil((new Date(current.ends_at).getTime() - nowMs) / 1000));
  } else if (current.status === "running" && current.last_started_at) {
    const elapsed = Math.floor(Math.max(0, nowMs - new Date(current.last_started_at).getTime()) / 1000);
    liveRemaining = Math.max(0, current.remaining_seconds - elapsed);
  }

  let patch: Record<string, unknown> = { updated_by: auth.user.id };
  if (action === "set_duration") {
    const nextDur = durationSeconds ?? current.duration_seconds;
    patch = {
      ...patch,
      duration_seconds: nextDur,
      remaining_seconds: nextDur,
      status: "waiting",
      started_at: null,
      last_started_at: null,
      ends_at: null,
    };
  } else if (action === "start" || action === "resume") {
    const nextRem = liveRemaining === 0 ? current.duration_seconds : liveRemaining;
    const endsAtIso = new Date(nowMs + nextRem * 1000).toISOString();
    patch = {
      ...patch,
      remaining_seconds: nextRem,
      status: "running",
      started_at: current.started_at ?? nowIso,
      last_started_at: nowIso,
      ends_at: endsAtIso,
    };
    await Promise.all([
      auth.supabase.from("rounds").update({ status: "open", enabled: true }).eq("id", roundId),
      auth.supabase
        .from("competition_settings")
        .update({ active_broadcast_round: roundId, updated_by: auth.user.id })
        .eq("id", 1),
    ]);
  } else if (action === "pause") {
    patch = {
      ...patch,
      remaining_seconds: liveRemaining,
      status: "paused",
      last_started_at: null,
      ends_at: null,
    };
  } else if (action === "reset") {
    patch = {
      ...patch,
      remaining_seconds: current.duration_seconds,
      status: "waiting",
      started_at: null,
      last_started_at: null,
      ends_at: null,
    };
  } else if (action === "stop") {
    patch = {
      ...patch,
      remaining_seconds: 0,
      status: "completed",
      last_started_at: null,
      ends_at: nowIso,
    };
    await auth.supabase.from("rounds").update({ status: "closed" }).eq("id", roundId);
  }

  const { data: updated, error: updateErr } = await auth.supabase
    .from("timers")
    .update(patch)
    .eq("round_id", roundId)
    .select("*")
    .single();

  if (updateErr) return NextResponse.json({ error: updateErr.message }, { status: 400 });
  invalidateCachePrefix("public:");

  await auth.supabase.from("activity_logs").insert({
    category: "timer",
    actor_name: auth.admin.display_name,
    actor_role: "admin",
    actor_user_id: auth.user.id,
    round_id: roundId,
    message: `Executed Round ${roundId} timer action: ${action.toUpperCase()}.`,
  });

  return NextResponse.json({ ok: true, timer: updated });
}
