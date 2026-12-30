import { NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/supabase/authGuard";

const QUESTION_COLS =
  "id, round_id, slot_number, prompt_text, status, created_by_username, updated_by_username, published_at, updated_at";

/**
 * Authenticated read-only endpoint for round questions.
 * - Admins receive all draft & published rows.
 * - Participants receive ONLY published rows for rounds unlocked for their team (enforced by RLS too).
 * - Guests receive 401; mutating HTTP methods are not exposed (405) and blocked by RLS.
 */
export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (auth.error || !auth.supabase || !auth.user) return auth.error;

  const url = new URL(request.url);
  const roundParam = url.searchParams.get("roundId");
  const hasRoundFilter = roundParam && ["1", "2", "3"].includes(roundParam);

  const { data: adminProfile } = await auth.supabase
    .from("admins")
    .select("user_id")
    .eq("user_id", auth.user.id)
    .eq("is_active", true)
    .maybeSingle();

  let query = auth.supabase
    .from("round_questions")
    .select(QUESTION_COLS)
    .order("round_id", { ascending: true })
    .order("slot_number", { ascending: true });

  if (!adminProfile) {
    query = query.eq("status", "published");
  }
  if (hasRoundFilter) {
    query = query.eq("round_id", Number(roundParam));
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json(
    { ok: true, questions: data ?? [] },
    { headers: { "Cache-Control": "private, max-age=3" } }
  );
}
