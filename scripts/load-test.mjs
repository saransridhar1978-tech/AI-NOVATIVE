/**
 * Local Concurrent Load Test for AI NOVATIVE – MEME MAKER
 * Simulates up to 200 concurrent participants hitting local Next.js endpoints.
 *
 * Usage:
 *   node scripts/load-test.mjs http://localhost:3000 200
 */

const baseUrl = process.argv[2] || "http://localhost:3000";
const concurrency = Math.max(10, Math.min(200, Number(process.argv[3]) || 200));
const targets = ["/", "/dashboard", "/api/health", "/api/competition/state"];

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx];
}

async function runWave(path, count) {
  const latencies = [];
  let ok = 0;
  let failed = 0;
  const start = performance.now();

  await Promise.all(
    Array.from({ length: count }, async () => {
      const t0 = performance.now();
      try {
        const res = await fetch(`${baseUrl}${path}`, { cache: "no-store" });
        await res.text();
        latencies.push(performance.now() - t0);
        if (res.ok) ok++;
        else failed++;
      } catch {
        latencies.push(performance.now() - t0);
        failed++;
      }
    })
  );

  const wallMs = performance.now() - start;
  latencies.sort((a, b) => a - b);
  return {
    path,
    count,
    ok,
    failed,
    wallMs: Number(wallMs.toFixed(1)),
    rps: Number(((count / wallMs) * 1000).toFixed(1)),
    p50: Number(percentile(latencies, 50).toFixed(1)),
    p95: Number(percentile(latencies, 95).toFixed(1)),
    p99: Number(percentile(latencies, 99).toFixed(1)),
  };
}

async function main() {
  console.log(`Running load test against ${baseUrl} with ${concurrency} concurrent requests per endpoint...\n`);
  for (const t of targets) {
    const r = await runWave(t, concurrency);
    console.log(
      `${r.path.padEnd(26)} | ok=${r.ok}/${r.count} fail=${r.failed} | ${r.rps} req/s | p50=${r.p50}ms p95=${r.p95}ms p99=${r.p99}ms`
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
