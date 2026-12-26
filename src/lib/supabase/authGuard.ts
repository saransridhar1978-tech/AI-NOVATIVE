import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "./server";

export function supabaseNotConfiguredResponse() {
  return NextResponse.json(
    {
      error: "Supabase backend credentials are not configured yet.",
      mode: "preview",
    },
    { status: 503 }
  );
}

/**
 * Verifies the caller against Supabase Auth server (getUser) for protected mutations.
 * Never rely on getSession() alone on the server.
 */
export async function requireAuthenticatedUser() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { error: supabaseNotConfiguredResponse(), supabase: null, user: null };
  }
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) {
    return {
      error: NextResponse.json({ error: "Authentication required." }, { status: 401 }),
      supabase: null,
      user: null,
    };
  }
  return { error: null, supabase, user };
}

export async function requireAdminUser() {
  const auth = await requireAuthenticatedUser();
  if (auth.error || !auth.supabase || !auth.user) return auth;

  const { data: admin, error } = await auth.supabase
    .from("admins")
    .select("user_id, username, display_name, role, is_active, must_change_password")
    .eq("user_id", auth.user.id)
    .eq("is_active", true)
    .maybeSingle();

  if (error || !admin) {
    return {
      error: NextResponse.json({ error: "Administrator access required." }, { status: 403 }),
      supabase: null,
      user: null,
      admin: null,
    };
  }
  return { error: null, supabase: auth.supabase, user: auth.user, admin };
}

export async function requireTeamUser() {
  const auth = await requireAuthenticatedUser();
  if (auth.error || !auth.supabase || !auth.user) return auth;

  const { data: team, error } = await auth.supabase
    .from("teams")
    .select("id, team_code, name, registration_status")
    .eq("user_id", auth.user.id)
    .maybeSingle();

  if (error || !team) {
    return {
      error: NextResponse.json({ error: "Team profile not found." }, { status: 403 }),
      supabase: null,
      user: null,
      team: null,
    };
  }
  if (team.registration_status !== "active") {
    return {
      error: NextResponse.json(
        { error: "Team participation is currently disabled by an administrator." },
        { status: 403 }
      ),
      supabase: null,
      user: null,
      team: null,
    };
  }
  return { error: null, supabase: auth.supabase, user: auth.user, team };
}
