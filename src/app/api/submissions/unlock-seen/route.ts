import { NextResponse } from "next/server";
import { z } from "zod";
import { requireTeamUser } from "@/lib/supabase/authGuard";

const schema = z.object({ roundId: z.union([z.literal(2), z.literal(3)]) });

export async function POST(request: Request) {
  const auth = await requireTeamUser();
  if (auth.error || !auth.supabase || !auth.team) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid roundId." }, { status: 400 });
  }

  const { error } = await auth.supabase
    .from("shortlists")
    .update({ unlock_seen: true })
    .eq("team_id", auth.team.id)
    .eq("round_id", parsed.data.roundId);

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
