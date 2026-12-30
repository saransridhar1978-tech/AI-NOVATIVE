import { NextResponse } from "next/server";
import { requireTeamUser } from "@/lib/supabase/authGuard";
import { MEME_STORAGE_BUCKET } from "@/lib/supabase/env";
import { checkRateLimit, invalidateSignedUrl, setCachedSignedUrl } from "@/lib/supabase/resilience";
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

  // Server-side round status + team eligibility checks (defense in depth alongside RLS)
  const [{ data: round }, { data: progress }] = await Promise.all([
    auth.supabase
      .from("rounds")
      .select("id, enabled, status, max_file_size_mb, deadline_at")
      .eq("id", input.roundId)
      .single(),
    auth.supabase
      .from("shortlists")
      .select("status")
      .eq("team_id", auth.team.id)
      .eq("round_id", input.roundId)
      .single(),
  ]);

  if (!round || !round.enabled || round.status !== "open") {
    return NextResponse.json(
      { error: `Round ${input.roundId} is currently closed.` },
      { status: 409 }
    );
  }

  if (round.deadline_at && Date.now() > new Date(round.deadline_at).getTime()) {
    return NextResponse.json(
      { error: `Round ${input.roundId} submission deadline has passed.` },
      { status: 409 }
    );
  }

  if (!progress || !["eligible", "submitted"].includes(progress.status)) {
    return NextResponse.json(
      { error: `Your team is not currently eligible to submit to Round ${input.roundId}.` },
      { status: 403 }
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
    return NextResponse.json(
      { error: upsertErr?.message ?? "Unable to save submission." },
      { status: 400 }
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
