import { NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/supabase/authGuard";
import { firstZodError, roundQuestionsSchema } from "@/lib/validation/schemas";

const QUESTION_COLS =
  "id, round_id, slot_number, prompt_text, status, created_by_username, updated_by_username, published_at, updated_at";

export async function GET() {
  const auth = await requireAdminUser();
  if (auth.error || !auth.supabase) return auth.error;

  const { data, error } = await auth.supabase
    .from("round_questions")
    .select(QUESTION_COLS)
    .order("round_id", { ascending: true })
    .order("status", { ascending: true })
    .order("slot_number", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true, questions: data ?? [] });
}

export async function PUT(request: Request) {
  const auth = await requireAdminUser();
  if (auth.error || !auth.supabase || !auth.admin || !auth.user) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = roundQuestionsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const { roundId, action, items } = parsed.data;
  const trimmedItems = items.map((item) => item.trim());
  const rpcName =
    action === "publish" ? "publish_round_questions" : "save_round_question_drafts";

  const { error: rpcErr } = await auth.supabase.rpc(rpcName, {
    p_round_id: roundId,
    p_prompts: trimmedItems,
  });

  if (rpcErr) {
    return NextResponse.json({ error: rpcErr.message }, { status: 400 });
  }

  const { data: questions, error: readErr } = await auth.supabase
    .from("round_questions")
    .select(QUESTION_COLS)
    .order("round_id", { ascending: true })
    .order("status", { ascending: true })
    .order("slot_number", { ascending: true });

  if (readErr) {
    return NextResponse.json({ error: readErr.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true, action, roundId, questions: questions ?? [] });
}
