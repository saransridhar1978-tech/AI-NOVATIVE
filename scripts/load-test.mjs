/**
 * Progressive Load Test Suite for AI NOVATIVE – MEME MAKER
 * Runs waves of 50, 100, 150, and 200 concurrent simulated participants.
 * Collects API latency, failure rates, status breakdown, and server memory telemetry.
 *
 * Usage:
 *   node scripts/load-test.mjs http://localhost:3000
 */

import os from "node:os";

const baseUrl = process.argv[2] || "http://localhost:3000";
const tiers = [50, 100, 150, 200];
const endpoints = ["/", "/dashboard", "/api/health", "/api/competition/state"];

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
}

async function fetchHealth() {
  try {
    const res = await fetch(`${baseUrl}/api/health`, { cache: "no-store" });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function runWave(path, concurrency) {
  const latencies = [];
  const statuses = new Map();
  let ok = 0;
  let failed = 0;
  const start = performance.now();

  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      const t0 = performance.now();
      try {
        const res = await fetch(`${baseUrl}${path}`, { cache: "no-store" });
        await res.text();
        latencies.push(performance.now() - t0);
        statuses.set(res.status, (statuses.get(res.status) || 0) + 1);
        if (res.ok) ok++;
        else failed++;
      } catch {
        latencies.push(performance.now() - t0);
        statuses.set("ERR", (statuses.get("ERR") || 0) + 1);
        failed++;
      }
    })
  );

  const wallMs = performance.now() - start;
  latencies.sort((a, b) => a - b);
  const avg = latencies.reduce((a, b) => a + b, 0) / Math.max(1, latencies.length);
  return {
    path,
    concurrency,
    ok,
    failed,
    rps: Number(((concurrency / wallMs) * 1000).toFixed(1)),
    avg: Number(avg.toFixed(1)),
    p50: Number(percentile(latencies, 50).toFixed(1)),
    p95: Number(percentile(latencies, 95).toFixed(1)),
    p99: Number(percentile(latencies, 99).toFixed(1)),
    statuses: Object.fromEntries(statuses),
  };
}

async function main() {
  const pre = await fetchHealth();
  console.log(`Target: ${baseUrl}`);
  console.log(`Mode: ${pre?.mode ?? "unknown"} | Supabase Connected: ${Boolean(pre?.supabaseConnected)}`);
  console.log(`Host CPUs: ${os.cpus().length} | Client RSS: ${(process.memoryUsage().rss / 1048576).toFixed(1)} MB`);
  console.log(`Server pre-test RSS: ${pre?.runtime?.rssMb ?? "n/a"} MB | Heap: ${pre?.runtime?.heapUsedMb ?? "n/a"} MB\n`);

  for (const tier of tiers) {
    console.log(`=== WAVE: ${tier} CONCURRENT SIMULATED PARTICIPANTS ===`);
    for (const ep of endpoints) {
      const r = await runWave(ep, tier);
      console.log(
        `  ${r.path.padEnd(24)} | ok=${r.ok}/${r.concurrency} fail=${r.failed} | ${String(r.rps).padStart(6)} req/s | avg=${r.avg}ms p50=${r.p50}ms p95=${r.p95}ms p99=${r.p99}ms`
      );
    }
    const mid = await fetchHealth();
    console.log(
      `  [server memory] rss=${mid?.runtime?.rssMb ?? "n/a"} MB | heap=${mid?.runtime?.heapUsedMb ?? "n/a"} MB | dbLatency=${mid?.dbLatencyMs ?? "preview (no DB)"}ms\n`
    );
  }

  console.log("NOTE: Database connections, Realtime connections, and Storage usage require live Supabase Nano credentials (.env.local) to measure against real Postgres.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
