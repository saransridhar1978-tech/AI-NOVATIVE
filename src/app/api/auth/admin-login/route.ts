import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { adminUsernameToEmail } from "@/lib/supabase/env";
import { checkRateLimit, getClientIp } from "@/lib/supabase/resilience";
import { adminLoginSchema, firstZodError } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  const rl = checkRateLimit(`admin-login:${getClientIp(request)}`, 12, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many administrator login attempts. Retry in ${rl.retryAfterSec}s.` },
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

  const parsed = adminLoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const email = adminUsernameToEmail(parsed.data.username);
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    return NextResponse.json({ error: "Invalid administrator credentials." }, { status: 401 });
  }

  const { data: admin, error: adminErr } = await supabase
    .from("admins")
    .select("user_id, username, display_name, role, is_active, must_change_password")
    .eq("user_id", data.user.id)
    .eq("is_active", true)
    .maybeSingle();

  if (adminErr || !admin) {
    await supabase.auth.signOut();
    return NextResponse.json(
      { error: "Account is not authorized as an active administrator." },
      { status: 403 }
    );
  }

  const nowIso = new Date().toISOString();
  await supabase
    .from("admins")
    .update({ last_login_at: nowIso })
    .eq("user_id", data.user.id);

  await supabase.from("activity_logs").insert({
    category: "auth",
    actor_name: admin.display_name,
    actor_role: "admin",
    actor_user_id: data.user.id,
    message: `${admin.display_name} (@${admin.username}) signed into the Curator Admin Portal.`,
  });

  return NextResponse.json({
    ok: true,
    admin: {
      username: admin.username,
      displayName: admin.display_name,
      role: admin.role,
      mustChangePassword: admin.must_change_password,
    },
  });
}
