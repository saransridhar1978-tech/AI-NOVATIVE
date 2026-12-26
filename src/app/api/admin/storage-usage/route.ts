import { NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/supabase/authGuard";
import { FREE_PLAN_STORAGE_BYTES } from "@/lib/supabase/env";

/**
 * Storage Usage Monitor (Admin Only)
 * Tracks aggregate submission bytes against the 1 GB Supabase Free Plan allowance.
 * Never deletes submissions automatically.
 */
export async function GET() {
  const auth = await requireAdminUser();
  if (auth.error || !auth.supabase) return auth.error;

  const { data, error } = await auth.supabase
    .from("submissions")
    .select("file_size_bytes, round_id");

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  const rows = data ?? [];
  const usedBytes = rows.reduce((sum, r) => sum + Number(r.file_size_bytes ?? 0), 0);
  const percentUsed = Number(((usedBytes / FREE_PLAN_STORAGE_BYTES) * 100).toFixed(2));
  const warningLevel =
    percentUsed >= 90 ? "critical" : percentUsed >= 75 ? "warning" : "healthy";

  return NextResponse.json({
    ok: true,
    bucket: "team-memes",
    fileCount: rows.length,
    usedBytes,
    limitBytes: FREE_PLAN_STORAGE_BYTES,
    percentUsed,
    warningLevel,
  });
}
