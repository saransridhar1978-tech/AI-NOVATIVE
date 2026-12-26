import { NextResponse } from "next/server";
import { requireTeamUser } from "@/lib/supabase/authGuard";
import { MEME_STORAGE_BUCKET } from "@/lib/supabase/env";
import { firstZodError, submissionMetadataSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  const auth = await requireTeamUser();
  if (auth.error || !auth.supabase || !auth.user || !auth.team) return auth.error;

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
  const expectedPrefix = `${auth.user.id}/${auth.team.team_code}/round-${input.roundId}/`;
  if (!input.storagePath.startsWith(expectedPrefix)) {
    return NextResponse.json(
      { error: "Invalid storage path ownership for this submission." },
      { status: 403 }
    );
  }

  // Server-side round status + team eligibility checks (defense in depth alongside RLS)
  const [{ data: round }, { data: progress }] = await Promise.all([
    auth.supabase
      .from("rounds")
      .select("id, enabled, status, max_file_size_mb")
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

  const nowIso = new Date().toISOString();
  const { data: saved, error: upsertErr } = await auth.supabase
    .from("submissions")
    .upsert(
      {
        team_id: auth.team.id,
        round_id: input.roundId,
        title: input.title,
        caption: input.caption ?? null,
        storage_path: input.storagePath,
        file_name: input.fileName,
        mime_type: input.mimeType,
        file_size_bytes: input.fileSizeBytes,
        status: "pending",
        submitted_at: nowIso,
      },
      { onConflict: "team_id,round_id" }
    )
    .select("*")
    .single();

  if (upsertErr) {
    return NextResponse.json({ error: upsertErr.message }, { status: 400 });
  }

  await auth.supabase.from("activity_logs").insert({
    category: "submission",
    actor_name: auth.team.name,
    actor_role: "participant",
    actor_user_id: auth.user.id,
    team_id: auth.team.id,
    round_id: input.roundId,
    message: `Submitted Round ${input.roundId} meme “${input.title}”.`,
  });

  const { data: signed } = await auth.supabase.storage
    .from(MEME_STORAGE_BUCKET)
    .createSignedUrl(input.storagePath, 3600);

  return NextResponse.json({
    ok: true,
    submission: { ...saved, signed_url: signed?.signedUrl ?? null },
  });
}
