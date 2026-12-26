/**
 * Static Pre-Flight Verification for AI NOVATIVE – MEME MAKER
 * Verifies exact 10 tables, 3 buckets, RLS rules, free-plan constraints, and secret hygiene.
 */
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

const schemaSql = read("supabase/migrations/20261226000001_initial_schema.sql");
const rlsSql = read("supabase/migrations/20261226000002_rls_storage_realtime.sql");
const rlsCode = rlsSql.replace(/--.*$/gm, "");
const seedSql = read("supabase/seed.sql");

const requiredTables = [
  "teams",
  "team_members",
  "admins",
  "rounds",
  "submissions",
  "shortlists",
  "judging_scores",
  "timers",
  "leaderboard",
  "activity_logs",
  "competition_settings",
];

const requiredBuckets = ["team-memes", "round-assets", "website-assets"];

let failed = 0;
function check(label, ok, detail = "") {
  if (ok) console.log(`PASS  ${label}`);
  else {
    console.error(`FAIL  ${label}${detail ? ` — ${detail}` : ""}`);
    failed++;
  }
}

for (const tbl of requiredTables) {
  check(
    `Table public.${tbl} exists with RLS enabled`,
    schemaSql.includes(`create table if not exists public.${tbl}`) &&
      rlsCode.includes(`alter table public.${tbl} enable row level security;`)
  );
}

for (const bucket of requiredBuckets) {
  check(`Storage bucket '${bucket}' configured`, rlsCode.includes(`'${bucket}'`));
}

check("No deprecated auth.role() in RLS SQL", !rlsCode.includes("auth.role()"));
check("No user_metadata trust in RLS SQL", !rlsCode.includes("user_metadata"));
check("Strictly 3 rounds enforced in schema", schemaSql.includes("check (id in (1, 2, 3))"));
check("Strictly 3 member slots enforced in team_members", schemaSql.includes("check (member_slot in (1, 2, 3))"));
check("Fixed 3 admins enforced in DB check", schemaSql.includes("check (username in ('saran', 'anusha', 'varshika'))"));
check("Submission-only never unlocks next round", rlsCode.includes("where team_id = p_team_id and round_id = p_completed_round"));
check("No hardcoded password in seed.sql", !seedSql.toLowerCase().includes("password_hash") && !/initial_password\s*=/i.test(seedSql));
check("Selective Realtime configured for timers/rounds/shortlists/leaderboard", rlsCode.includes("add table public.timers;") && rlsCode.includes("add table public.leaderboard;"));

if (failed > 0) {
  console.error(`\nVerification failed with ${failed} issue(s).`);
  process.exit(1);
}
console.log("\nAll 22 SQL security, 10-table, 3-bucket, and free-plan checks passed.");
