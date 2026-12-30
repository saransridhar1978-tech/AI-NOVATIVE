import { NextResponse } from "next/server";
import { requireTeamUser } from "@/lib/supabase/authGuard";
import { MEME_STORAGE_BUCKET } from "@/lib/supabase/env";
import { checkRateLimit, invalidateSignedUrl, setCachedSignedUrl } from "@/lib/supabase/resilience";
import { syncExpiredRoundsIfNeeded } from "@/lib/supabase/serverTimerSync";
import { firstZodError, submissionMetadataSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  const auth = await requireTeamUser();
  if (auth.error || !auth.supabase || !auth.user || !auth.team) return auth.error;

  const rl = checkRateLimit(`sub:${auth.user.id}`, 30, 5 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many submission updates. Retry in ${rl.retryAfterSec}s.` },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = submissionMetadataSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const input = parsed.data;

  // Authoritative server-side round + timer check (NO shortlist lock, NO expired-deadline block).
  const [{ data: round }, { data: timer }] = await Promise.all([
    auth.supabase
      .from("rounds")
      .select("id, enabled, status, max_file_size_mb")
      .eq("id", input.roundId)
      .single(),
    auth.supabase
      .from("timers")
      .select("round_id, status, ends_at")
      .eq("round_id", input.roundId)
      .single(),
  ]);

  if (!round || !timer) {
    return NextResponse.json({ error: `Round ${input.roundId} not found.` }, { status: 404 });
  }

  // Automatically close round server-side if its timer has reached zero
  const closedByExpiry = await syncExpiredRoundsIfNeeded([timer]);
  if (closedByExpiry) {
    return NextResponse.json(
      { error: "ROUND ENDED – SUBMISSIONS CLOSED" },
      { status: 409 }
    );
  }

  const endsAtMs = timer.ends_at ? new Date(timer.ends_at).getTime() : NaN;
  const isExpired =
    timer.status === "completed" ||
    (timer.status === "running" && !Number.isNaN(endsAtMs) && Date.now() >= endsAtMs);

  if (!round.enabled || round.status !== "open" || isExpired) {
    return NextResponse.json(
      { error: "ROUND ENDED – SUBMISSIONS CLOSED" },
      { status: 409 }
    );
  }

  if (timer.status !== "running" || Number.isNaN(endsAtMs)) {
    return NextResponse.json(
      {
        error:
          timer.status === "paused"
            ? `Round ${input.roundId} is temporarily paused by the administrator.`
            : `Round ${input.roundId} has not been started yet.`,
      },
      { status: 409 }
    );
  }

  if (input.fileSizeBytes > round.max_file_size_mb * 1024 * 1024) {
    return NextResponse.json(
      { error: `File size exceeds the ${round.max_file_size_mb} MB limit.` },
      { status: 400 }
    );
  }

  // Validate published question linkage when submitting per question
  let resolvedQuestionId: string | null = null;
  let resolvedQuestionSlot: number | null = null;
  if (input.questionId) {
    const { data: qRow } = await auth.supabase
      .from("round_questions")
      .select("id, round_id, slot_number, status")
      .eq("id", input.questionId)
      .maybeSingle();

    if (!qRow || qRow.status !== "published" || Number(qRow.round_id) !== input.roundId) {
      return NextResponse.json(
        { error: "Selected question is not published or does not belong to this round." },
        { status: 403 }
      );
    }
    resolvedQuestionId = String(qRow.id);
    resolvedQuestionSlot = Number(qRow.slot_number);
  }

  const expectedPrefix = resolvedQuestionSlot
    ? `${auth.user.id}/${auth.team.team_code}/round-${input.roundId}/q-${resolvedQuestionSlot}/`
    : `${auth.user.id}/${auth.team.team_code}/round-${input.roundId}/`;

  if (!input.storagePath.startsWith(expectedPrefix)) {
    return NextResponse.json(
      { error: "Invalid storage path ownership for this submission." },
      { status: 403 }
    );
  }

  const nowIso = new Date().toISOString();
  const payload = {
    team_id: auth.team.id,
    round_id: input.roundId,
    question_id: resolvedQuestionId,
    question_slot: resolvedQuestionSlot,
    title: input.title,
    caption: input.caption ?? null,
    storage_path: input.storagePath,
    file_name: input.fileName,
    mime_type: input.mimeType,
    file_size_bytes: input.fileSizeBytes,
    status: "pending",
    submitted_at: nowIso,
  };

  let saved: Record<string, unknown> | null = null;
  let upsertErr: { message: string } | null = null;

  if (resolvedQuestionId) {
    const res = await auth.supabase
      .from("submissions")
      .upsert(payload, { onConflict: "team_id,question_id" })
      .select("*")
      .single();
    saved = (res.data as Record<string, unknown> | null) ?? null;
    upsertErr = res.error;
  } else {
    const { data: existing } = await auth.supabase
      .from("submissions")
      .select("id")
      .eq("team_id", auth.team.id)
      .eq("round_id", input.roundId)
      .is("question_id", null)
      .maybeSingle();

    const res = existing
      ? await auth.supabase
          .from("submissions")
          .update(payload)
          .eq("id", existing.id)
          .select("*")
          .single()
      : await auth.supabase.from("submissions").insert(payload).select("*").single();
    saved = (res.data as Record<string, unknown> | null) ?? null;
    upsertErr = res.error;
  }

  if (upsertErr || !saved) {
    const msg = upsertErr?.message ?? "Unable to save submission.";
    const isRlsExpired = /row-level security/i.test(msg);
    return NextResponse.json(
      { error: isRlsExpired ? "ROUND ENDED – SUBMISSIONS CLOSED" : msg },
      { status: isRlsExpired ? 409 : 400 }
    );
  }

  const label = resolvedQuestionSlot ? `Question ${resolvedQuestionSlot} ` : "";
  await auth.supabase.from("activity_logs").insert({
    category: "submission",
    actor_name: auth.team.name,
    actor_role: "participant",
    actor_user_id: auth.user.id,
    team_id: auth.team.id,
    round_id: input.roundId,
    message: `Submitted Round ${input.roundId} ${label}meme “${input.title}”.`,
  });

  invalidateSignedUrl(input.storagePath);
  const { data: signed } = await auth.supabase.storage
    .from(MEME_STORAGE_BUCKET)
    .createSignedUrl(input.storagePath, 3600);
  if (signed?.signedUrl) {
    setCachedSignedUrl(input.storagePath, signed.signedUrl);
  }

  return NextResponse.json({
    ok: true,
    submission: { ...saved, signed_url: signed?.signedUrl ?? null },
  });
}
