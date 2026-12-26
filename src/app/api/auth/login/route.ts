import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { checkRateLimit, getClientIp } from "@/lib/supabase/resilience";
import { firstZodError, participantLoginSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  const rl = checkRateLimit(`login:${getClientIp(request)}`, 25, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many login attempts. Retry in ${rl.retryAfterSec}s.` },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase backend credentials are not configured yet.", mode: "preview" },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = participantLoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    return NextResponse.json({ error: "Invalid Team Email ID or password." }, { status: 401 });
  }

  const { data: team, error: teamErr } = await supabase
    .from("teams")
    .select("id, team_code, name, registration_status")
    .eq("user_id", data.user.id)
    .maybeSingle();

  if (teamErr || !team) {
    await supabase.auth.signOut();
    return NextResponse.json(
      { error: "No participant team profile is associated with this account." },
      { status: 403 }
    );
  }

  if (team.registration_status !== "active") {
    await supabase.auth.signOut();
    return NextResponse.json(
      { error: "This team's participation is currently disabled by an administrator." },
      { status: 403 }
    );
  }

  const nowIso = new Date().toISOString();
  await supabase
    .from("teams")
    .update({ login_status: "online", last_active_at: nowIso })
    .eq("id", team.id);

  await supabase.from("activity_logs").insert({
    category: "auth",
    actor_name: team.name,
    actor_role: "participant",
    actor_user_id: data.user.id,
    team_id: team.id,
    message: `Team ${team.team_code} signed into the Participant Portal.`,
  });

  return NextResponse.json({ ok: true, team });
}
