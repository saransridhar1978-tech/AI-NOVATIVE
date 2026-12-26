import { NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/supabase/authGuard";
import { adminUsernameToEmail } from "@/lib/supabase/env";
import { firstZodError, passwordChangeSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  const auth = await requireAdminUser();
  if (auth.error || !auth.supabase || !auth.admin || !auth.user) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = passwordChangeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  // Re-verify the administrator's current password before allowing rotation
  const email = auth.user.email || adminUsernameToEmail(auth.admin.username);
  const { error: verifyErr } = await auth.supabase.auth.signInWithPassword({
    email,
    password: parsed.data.currentPassword,
  });
  if (verifyErr) {
    return NextResponse.json({ error: "Current password is incorrect." }, { status: 401 });
  }

  const { error: updateErr } = await auth.supabase.auth.updateUser({
    password: parsed.data.newPassword,
  });
  if (updateErr) {
    return NextResponse.json({ error: updateErr.message }, { status: 400 });
  }

  const nowIso = new Date().toISOString();
  await auth.supabase
    .from("admins")
    .update({ must_change_password: false, password_changed_at: nowIso })
    .eq("user_id", auth.user.id);

  await auth.supabase.from("activity_logs").insert({
    category: "admin",
    actor_name: auth.admin.display_name,
    actor_role: "admin",
    actor_user_id: auth.user.id,
    message: `${auth.admin.display_name} (@${auth.admin.username}) rotated their independent password.`,
  });

  return NextResponse.json({ ok: true, updatedAt: nowIso });
}
