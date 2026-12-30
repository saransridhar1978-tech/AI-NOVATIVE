import { createSupabaseAdminClient } from "./admin";
import { invalidateCachePrefix } from "./resilience";

export interface TimerRowLike {
  round_id: number;
  status: string;
  ends_at?: string | null;
}

/**
 * Checks whether any running timer has reached or passed its authoritative server ends_at.
 * When expired, atomically closes ONLY the expired round(s) using guarded conditional updates
 * so concurrent requests never double-log or close unrelated rounds.
 *
 * Returns true if one or more rounds were transitioned to CLOSED.
 */
export async function syncExpiredRoundsIfNeeded(timers: TimerRowLike[]): Promise<boolean> {
  const nowMs = Date.now();
  const expiredIds = timers
    .filter(
      (t) =>
        t.status === "running" &&
        t.ends_at &&
        new Date(t.ends_at).getTime() <= nowMs
    )
    .map((t) => Number(t.round_id))
    .filter((id) => id === 1 || id === 2 || id === 3);

  if (expiredIds.length === 0) return false;

  const adminClient = createSupabaseAdminClient();
  if (!adminClient) return false;

  const nowIso = new Date(nowMs).toISOString();
  let closedAny = false;

  for (const roundId of expiredIds) {
    // Conditional UPDATE acts as an atomic CAS guard: only the winning request transitions status.
    const { data: flipped } = await adminClient
      .from("timers")
      .update({
        status: "completed",
        remaining_seconds: 0,
        last_started_at: null,
      })
      .eq("round_id", roundId)
      .eq("status", "running")
      .lte("ends_at", nowIso)
      .select("round_id");

    if (flipped && flipped.length > 0) {
      closedAny = true;
      await Promise.all([
        adminClient.from("rounds").update({ status: "closed" }).eq("id", roundId),
        adminClient.from("activity_logs").insert({
          category: "timer",
          actor_name: "System Timer",
          actor_role: "system",
          round_id: roundId,
          message: `Round ${roundId} timer reached zero — round automatically closed.`,
        }),
      ]);
    }
  }

  if (closedAny) {
    invalidateCachePrefix("public:");
  }
  return closedAny;
}
