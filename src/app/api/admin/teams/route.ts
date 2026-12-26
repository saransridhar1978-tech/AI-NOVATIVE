import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminUser } from "@/lib/supabase/authGuard";
import { firstZodError } from "@/lib/validation/schemas";

const patchTeamSchema = z.object({
  teamId: z.string().uuid(),
  registrationStatus: z.enum(["active", "disabled"]),
});

export async function GET(request: Request) {
  const auth = await requireAdminUser();
  if (auth.error || !auth.supabase) return auth.error;

  const url = new URL(request.url);
  const page = Math.max(1, Number(url.searchParams.get("page")) || 1);
  const pageSize = Math.min(100, Math.max(10, Number(url.searchParams.get("pageSize")) || 50));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const { data, count, error } = await auth.supabase
    .from("teams")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(from, to);

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true, teams: data ?? [], total: count ?? 0, page, pageSize });
}

export async function PATCH(request: Request) {
  const auth = await requireAdminUser();
  if (auth.error || !auth.supabase || !auth.admin || !auth.user) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = patchTeamSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const patch: Record<string, unknown> = {
    registration_status: parsed.data.registrationStatus,
  };
  if (parsed.data.registrationStatus === "disabled") {
    patch.login_status = "offline";
  }

  const { data: team, error } = await auth.supabase
    .from("teams")
    .update(patch)
    .eq("id", parsed.data.teamId)
    .select("id, team_code, name, registration_status, login_status")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  await auth.supabase.from("activity_logs").insert({
    category: "admin",
    actor_name: auth.admin.display_name,
    actor_role: "admin",
    actor_user_id: auth.user.id,
    team_id: team.id,
    message: `${parsed.data.registrationStatus === "active" ? "Enabled" : "Disabled"} participation for ${team.name} (${team.team_code}).`,
  });

  return NextResponse.json({ ok: true, team });
}
