import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit, getClientIp } from "@/lib/supabase/resilience";
import { firstZodError, teamRegistrationSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  const rl = checkRateLimit(`register:${getClientIp(request)}`, 10, 5 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many registration requests. Retry in ${rl.retryAfterSec}s.` },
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

  const parsed = teamRegistrationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const input = parsed.data;
  const adminClient = createSupabaseAdminClient();

  let userId: string | null = null;

  if (adminClient) {
    // Check uniqueness cleanly without PostgREST filter string interpolation
    const [{ data: existingCode }, { data: existingEmail }] = await Promise.all([
      adminClient.from("teams").select("id").eq("team_code", input.teamCode).maybeSingle(),
      adminClient.from("teams").select("id").eq("email", input.email).maybeSingle(),
    ]);

    if (existingCode) {
      return NextResponse.json(
        { error: `Team ID ${input.teamCode} is already registered.` },
        { status: 409 }
      );
    }
    if (existingEmail) {
      return NextResponse.json(
        { error: "This Team Email ID is already registered." },
        { status: 409 }
      );
    }

    const { data: createdAuth, error: authErr } = await adminClient.auth.admin.createUser({
      email: input.email,
      password: input.password,
      email_confirm: true,
      app_metadata: { role: "participant", team_code: input.teamCode },
      user_metadata: { team_name: input.name },
    });

    if (authErr || !createdAuth.user) {
      return NextResponse.json(
        { error: authErr?.message || "Unable to create team account." },
        { status: 400 }
      );
    }

    userId = createdAuth.user.id;

    const { data: team, error: teamErr } = await adminClient
      .from("teams")
      .insert({
        user_id: userId,
        team_code: input.teamCode,
        name: input.name,
        leader_name: input.leaderName,
        member_2_name: input.member2Name,
        member_3_name: input.member3Name,
        college: input.college,
        email: input.email,
        registration_status: "active",
        login_status: "online",
      })
      .select("id, team_code, name, leader_name, member_2_name, member_3_name, college, email")
      .single();

    if (teamErr) {
      // Roll back Auth user to avoid orphaned accounts
      await adminClient.auth.admin.deleteUser(userId);
      return NextResponse.json({ error: teamErr.message }, { status: 400 });
    }

    await adminClient.from("activity_logs").insert({
      category: "registration",
      actor_name: input.name,
      actor_role: "participant",
      actor_user_id: userId,
      team_id: team.id,
      message: `Registered new 3-member team ${input.teamCode} from ${input.college}.`,
    });

    // Establish cookie-backed session immediately for seamless dashboard entry
    await supabase.auth.signInWithPassword({
      email: input.email,
      password: input.password,
    });

    return NextResponse.json({ ok: true, team }, { status: 201 });
  }

  // Fallback registration path when only publishable key is present (uses standard signUp)
  const { data: signUpData, error: signUpErr } = await supabase.auth.signUp({
    email: input.email,
    password: input.password,
    options: { data: { team_name: input.name } },
  });

  if (signUpErr || !signUpData.user) {
    return NextResponse.json(
      { error: signUpErr?.message || "Unable to register account." },
      { status: 400 }
    );
  }

  if (!signUpData.session) {
    return NextResponse.json(
      {
        ok: true,
        requiresEmailConfirmation: true,
        message: "Account created. Please confirm your email before signing in.",
      },
      { status: 201 }
    );
  }

  const { data: team, error: insertErr } = await supabase
    .from("teams")
    .insert({
      user_id: signUpData.user.id,
      team_code: input.teamCode,
      name: input.name,
      leader_name: input.leaderName,
      member_2_name: input.member2Name,
      member_3_name: input.member3Name,
      college: input.college,
      email: input.email,
      registration_status: "active",
      login_status: "online",
    })
    .select("id, team_code, name, leader_name, member_2_name, member_3_name, college, email")
    .single();

  if (insertErr) {
    return NextResponse.json({ error: insertErr.message }, { status: 400 });
  }

  await supabase.from("activity_logs").insert({
    category: "registration",
    actor_name: input.name,
    actor_role: "participant",
    actor_user_id: signUpData.user.id,
    team_id: team.id,
    message: `Registered new 3-member team ${input.teamCode} from ${input.college}.`,
  });

  return NextResponse.json({ ok: true, team }, { status: 201 });
}
