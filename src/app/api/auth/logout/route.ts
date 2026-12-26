import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ ok: true, mode: "preview" });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    const { data: team } = await supabase
      .from("teams")
      .select("id, name")
      .eq("user_id", user.id)
      .maybeSingle();

    if (team) {
      await supabase
        .from("teams")
        .update({ login_status: "offline", last_active_at: new Date().toISOString() })
        .eq("id", team.id);
      await supabase.from("activity_logs").insert({
        category: "auth",
        actor_name: team.name,
        actor_role: "participant",
        actor_user_id: user.id,
        team_id: team.id,
        message: `${team.name} signed out.`,
      });
    }
  }

  await supabase.auth.signOut();
  return NextResponse.json({ ok: true });
}
