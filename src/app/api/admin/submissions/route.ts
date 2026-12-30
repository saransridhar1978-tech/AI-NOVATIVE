import { NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/supabase/authGuard";
import { MEME_STORAGE_BUCKET } from "@/lib/supabase/env";
import { getCachedSignedUrl, setCachedSignedUrl } from "@/lib/supabase/resilience";
import { firstZodError, submissionStatusSchema } from "@/lib/validation/schemas";

const SUB_COLS =
  "id, team_id, round_id, question_id, question_slot, title, caption, storage_path, file_name, mime_type, file_size_bytes, status, submitted_at";

/**
 * Paginated Meme Submissions Listing for Admin Gallery (Nano Compute Friendly).
 */
export async function GET(request: Request) {
  const auth = await requireAdminUser();
  if (auth.error || !auth.supabase) return auth.error;

  const url = new URL(request.url);
  const page = Math.max(1, Number(url.searchParams.get("page")) || 1);
  const pageSize = Math.min(48, Math.max(6, Number(url.searchParams.get("pageSize")) || 12));
  const roundParam = url.searchParams.get("roundId");
  const statusParam = url.searchParams.get("status");
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = auth.supabase
    .from("submissions")
    .select(SUB_COLS, { count: "exact" })
    .order("submitted_at", { ascending: false })
    .range(from, to);

  if (roundParam && ["1", "2", "3"].includes(roundParam)) {
    query = query.eq("round_id", Number(roundParam));
  }
  if (statusParam && ["pending", "approved", "shortlisted", "rejected"].includes(statusParam)) {
    query = query.eq("status", statusParam);
  }

  const { data, count, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  const rows = data ?? [];
  const missing = rows
    .map((r) => String(r.storage_path))
    .filter((p) => p && !getCachedSignedUrl(p));

  if (missing.length > 0) {
    const { data: signed } = await auth.supabase.storage
      .from(MEME_STORAGE_BUCKET)
      .createSignedUrls(missing, 3600);
    signed?.forEach((entry) => {
      if (entry.path && entry.signedUrl) {
        setCachedSignedUrl(entry.path, entry.signedUrl);
      }
    });
  }

  return NextResponse.json({
    ok: true,
    page,
    pageSize,
    total: count ?? 0,
    submissions: rows.map((r) => ({
      ...r,
      signed_url: getCachedSignedUrl(String(r.storage_path)) ?? null,
    })),
  });
}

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
