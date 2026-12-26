import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export async function GET() {
  const configured = isSupabaseConfigured();
  if (!configured) {
    return NextResponse.json({
      ok: true,
      app: "AI NOVATIVE – MEME MAKER",
      mode: "preview",
      supabaseConnected: false,
      roundsConfigured: 3,
      message: "Frontend ready. Add Supabase env vars to activate live database mode.",
    });
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { count, error } = await supabase!
      .from("rounds")
      .select("id", { count: "exact", head: true });

    if (error) {
      return NextResponse.json(
        { ok: false, mode: "supabase", supabaseConnected: false, error: error.message },
        { status: 503 }
      );
    }

    return NextResponse.json({
      ok: true,
      app: "AI NOVATIVE – MEME MAKER",
      mode: "supabase",
      supabaseConnected: true,
      roundsConfigured: count ?? 0,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, mode: "supabase", error: err instanceof Error ? err.message : "Health check failed" },
      { status: 500 }
    );
  }
}
