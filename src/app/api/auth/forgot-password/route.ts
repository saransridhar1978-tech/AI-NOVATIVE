import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { checkRateLimit, getClientIp } from "@/lib/supabase/resilience";
import { firstZodError } from "@/lib/validation/schemas";

const schema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid Team Email ID."),
});

export async function POST(request: Request) {
  const rl = checkRateLimit(`forgot:${getClientIp(request)}`, 6, 5 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many recovery requests. Retry in ${rl.retryAfterSec}s.` },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({
      ok: true,
      mode: "preview",
      message: "Password reset simulated. Configure Supabase Auth to send recovery emails.",
    });
  }

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const origin = request.headers.get("origin") || process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${origin}/`,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  // Always return a generic success response to prevent account enumeration
  return NextResponse.json({
    ok: true,
    mode: "supabase",
    message: "If an account exists for that email, a password recovery link has been dispatched.",
  });
}
