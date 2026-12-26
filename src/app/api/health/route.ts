import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getCachedValue, setCachedValue } from "@/lib/supabase/resilience";

let healthInFlight: Promise<{ count: number; dbLatencyMs: number }> | null = null;

export async function GET() {
  const configured = isSupabaseConfigured();
  const mem = process.memoryUsage();
  const runtime = {
    uptimeSeconds: Math.round(process.uptime()),
    rssMb: Number((mem.rss / (1024 * 1024)).toFixed(1)),
    heapUsedMb: Number((mem.heapUsed / (1024 * 1024)).toFixed(1)),
    connectionMode: "postgrest-http-pooled",
  };

  if (!configured) {
    return NextResponse.json(
      {
        ok: true,
        app: "AI NOVATIVE – MEME MAKER",
        mode: "preview",
        supabaseConnected: false,
        roundsConfigured: 3,
        runtime,
        message: "Frontend ready. Add Supabase env vars to activate live Nano compute testing.",
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const cached = getCachedValue<{ count: number; dbLatencyMs: number }>("health:db");
    let stats: { count: number; dbLatencyMs: number };
    if (cached) {
      stats = cached;
    } else {
      if (!healthInFlight) {
        healthInFlight = (async () => {
          const t0 = performance.now();
          const supabase = await createSupabaseServerClient();
          const { count, error } = await supabase!
            .from("rounds")
            .select("id", { count: "exact", head: true });
          const dbLatencyMs = Number((performance.now() - t0).toFixed(1));
          if (error) throw error;
          const out = { count: count ?? 0, dbLatencyMs };
          setCachedValue("health:db", out, 10_000);
          return out;
        })().finally(() => {
          healthInFlight = null;
        });
      }
      stats = await healthInFlight;
    }

    return NextResponse.json({
      ok: true,
      app: "AI NOVATIVE – MEME MAKER",
      mode: "supabase",
      supabaseConnected: true,
      roundsConfigured: stats.count,
      dbLatencyMs: stats.dbLatencyMs,
      runtime,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, mode: "supabase", error: err instanceof Error ? err.message : "Health check failed" },
      { status: 503 }
    );
  }
}
