/**
 * Live Isolated Integration & Security Test Suite for AI-NOVATIVE (ihdflwrgxmrzlalffuuz)
 * --------------------------------------------------------------------------------------
 * Tests against the REAL Supabase Nano database + local Next.js server using ephemeral
 * isolated test records ONLY, and cleans up ONLY the exact records it created.
 * Never touches real participant rows, admin rows, or the old AI ARENA project.
 * Never prints any secret keys.
 */

import fs from "node:fs";
import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocal() {
  const raw = fs.readFileSync(".env.local", "utf8");
  const env = {};
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq > 0) env[trimmed.slice(0, eq)] = trimmed.slice(eq + 1);
  }
  return env;
}

const env = loadEnvLocal();
const SUPABASE_URL = env.NEXT_PUBLIC_SUPABASE_URL;
const PUBLISHABLE_KEY = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const SECRET_KEY = env.SUPABASE_SECRET_KEY;
const APP_URL = process.argv[2] || "http://localhost:3000";

if (!SUPABASE_URL?.includes("ihdflwrgxmrzlalffuuz")) {
  console.error("Safety abort: NEXT_PUBLIC_SUPABASE_URL does not target ihdflwrgxmrzlalffuuz.");
  process.exit(1);
}

const adminSb = createClient(SUPABASE_URL, SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});
const anonSb = createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const runTag = crypto.randomBytes(4).toString("hex").toUpperCase();
const createdUserIds = [];
const uploadedPaths = [];
let passed = 0;
let failed = 0;

function check(label, ok, detail = "") {
  if (ok) {
    console.log(`PASS  ${label}${detail ? ` (${detail})` : ""}`);
    passed++;
  } else {
    console.error(`FAIL  ${label}${detail ? ` — ${detail}` : ""}`);
    failed++;
  }
}

async function createTempTeam(suffix) {
  const email = `itest_${runTag.toLowerCase()}_${suffix}@ainovative.test`;
  const password = `Tmp!${crypto.randomBytes(12).toString("base64url")}`;
  const teamCode = `ITEST_${runTag}_${suffix}`.slice(0, 20);

  const { data: u, error: uErr } = await adminSb.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: { role: "participant", team_code: teamCode },
  });
  if (uErr) throw uErr;
  createdUserIds.push(u.user.id);

  const { data: team, error: tErr } = await adminSb
    .from("teams")
    .insert({
      user_id: u.user.id,
      team_code: teamCode,
      name: `ITest Squad ${suffix}`,
      leader_name: "Leader Test",
      member_2_name: "Member Two",
      member_3_name: "Member Three",
      college: "Integration Test Lab",
      email,
      registration_status: "active",
      login_status: "online",
    })
    .select("id, team_code, user_id, email")
    .single();
  if (tErr) throw tErr;

  return { userId: u.user.id, email, password, team };
}

async function cleanup() {
  if (uploadedPaths.length > 0) {
    await adminSb.storage.from("team-memes").remove(uploadedPaths).catch(() => null);
  }
  for (const uid of createdUserIds) {
    await adminSb.auth.admin.deleteUser(uid).catch(() => null);
  }
}

async function run() {
  try {
    // 1. Live /api/health DB connectivity
    const hRes = await fetch(`${APP_URL}/api/health`, { cache: "no-store" });
    const hJson = await hRes.json();
    check(
      "App /api/health connects to live AI-NOVATIVE DB",
      hRes.ok && hJson.mode === "supabase" && hJson.supabaseConnected === true && hJson.roundsConfigured === 3,
      `mode=${hJson.mode} rounds=${hJson.roundsConfigured} dbLatency=${hJson.dbLatencyMs}ms`
    );

    // 2. Anon read checks & RLS denial checks
    const { data: pubRounds } = await anonSb.from("rounds").select("id");
    check("Anon reads public rounds (3 rows)", pubRounds?.length === 3, `count=${pubRounds?.length}`);

    const { data: anonTeams } = await anonSb.from("teams").select("id");
    check("RLS blocks anon from reading public.teams", (anonTeams?.length ?? 0) === 0, `rows=${anonTeams?.length ?? 0}`);

    const { data: anonAdmins } = await anonSb.from("admins").select("username");
    check("RLS blocks anon from reading public.admins", (anonAdmins?.length ?? 0) === 0, `rows=${anonAdmins?.length ?? 0}`);

    const { data: anonScores } = await anonSb.from("judging_scores").select("id");
    check("RLS blocks anon from reading judging_scores", (anonScores?.length ?? 0) === 0);

    // 3. Create 2 isolated test teams & verify triggers
    const teamA = await createTempTeam("A");
    const teamB = await createTempTeam("B");

    const { data: membersA } = await adminSb
      .from("team_members")
      .select("member_slot")
      .eq("team_id", teamA.team.id);
    check("Trigger auto-creates exactly 3 team_members rows", membersA?.length === 3);

    const { data: slA } = await adminSb
      .from("shortlists")
      .select("round_id, status")
      .eq("team_id", teamA.team.id)
      .order("round_id");
    check(
      "Trigger sets R1=eligible, R2=locked, R3=locked",
      slA?.length === 3 && slA[0].status === "eligible" && slA[1].status === "locked" && slA[2].status === "locked"
    );

    // 4. Sign in as Team A using real Supabase Auth (publishable key)
    const sbA = createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: signA, error: signAErr } = await sbA.auth.signInWithPassword({
      email: teamA.email,
      password: teamA.password,
    });
    check("Participant Auth sign-in succeeds", !signAErr && Boolean(signA.session), `uid_match=${signA.user?.id === teamA.userId}`);

    // 5. Team isolation: Team A cannot see Team B
    const { data: visibleTeams } = await sbA.from("teams").select("id");
    check(
      "RLS isolates Team A from Team B",
      visibleTeams?.length === 1 && visibleTeams[0].id === teamA.team.id,
      `visible=${visibleTeams?.length}`
    );

    // 6. Tamper test: Team A cannot unlock Round 2 or shortlist itself
    const { error: tamperErr } = await sbA
      .from("shortlists")
      .update({ status: "eligible" })
      .eq("team_id", teamA.team.id)
      .eq("round_id", 2);
    check("Trigger blocks participant from self-unlocking Round 2", Boolean(tamperErr));

    // 7. Tamper test: Team A cannot call admin shortlist RPC
    const { error: rpcErr } = await sbA.rpc("shortlist_team_for_next_round", {
      p_team_id: teamA.team.id,
      p_completed_round: 1,
    });
    check("RPC blocks non-admin from shortlisting", Boolean(rpcErr));

    // 8. Private Storage test: upload valid PNG, replace (upsert), signed URL, deny Team B, deny invalid MIME
    const tinyPng = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
      "base64"
    );
    const storagePath = `${teamA.userId}/${teamA.team.team_code}/round-1/meme.png`;
    uploadedPaths.push(storagePath);

    const { error: up1Err } = await sbA.storage
      .from("team-memes")
      .upload(storagePath, tinyPng, { contentType: "image/png", upsert: true });
    check("Private bucket team-memes upload succeeds for owner", !up1Err, up1Err?.message || "");

    const { error: up2Err } = await sbA.storage
      .from("team-memes")
      .upload(storagePath, tinyPng, { contentType: "image/png", upsert: true });
    check("Private bucket team-memes replace (upsert) succeeds", !up2Err, up2Err?.message || "");

    const { error: badMimeErr } = await sbA.storage
      .from("team-memes")
      .upload(`${teamA.userId}/${teamA.team.team_code}/round-1/bad.txt`, Buffer.from("nope"), {
        contentType: "text/plain",
      });
    check("Storage bucket rejects disallowed MIME (text/plain)", Boolean(badMimeErr));

    const { data: signed } = await sbA.storage.from("team-memes").createSignedUrl(storagePath, 60);
    check("Owner receives signed URL for private submission", Boolean(signed?.signedUrl));

    const sbB = createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    await sbB.auth.signInWithPassword({ email: teamB.email, password: teamB.password });
    const { data: bRead } = await sbB.storage.from("team-memes").createSignedUrl(storagePath, 60);
    check("Storage RLS blocks Team B from signing Team A's meme", !bRead?.signedUrl);

    // 9. Submission insert marks Round 1 'submitted' and does NOT unlock Round 2
    const { error: subErr } = await sbA.from("submissions").insert({
      team_id: teamA.team.id,
      round_id: 1,
      title: "Integration Test Meme",
      storage_path: storagePath,
      file_name: "meme.png",
      mime_type: "image/png",
      file_size_bytes: tinyPng.length,
    });
    check("Eligible team can insert Round 1 submission", !subErr, subErr?.message || "");

    const { data: slAfter } = await sbA
      .from("shortlists")
      .select("round_id, status")
      .eq("team_id", teamA.team.id)
      .order("round_id");
    check(
      "Submission sets R1=submitted and keeps R2 LOCKED",
      slAfter?.[0]?.status === "submitted" && slAfter?.[1]?.status === "locked"
    );

    // 10. Next.js Protected Admin API rejects participant session (401/403)
    const adminApiRes = await fetch(`${APP_URL}/api/admin/storage-usage`, { cache: "no-store" });
    check(
      "Protected /api/admin/storage-usage rejects unauthenticated caller",
      adminApiRes.status === 401 || adminApiRes.status === 403,
      `status=${adminApiRes.status}`
    );

    // 11. Next.js /api/auth/login + /api/auth/admin-login reject invalid creds cleanly
    const badAdminRes = await fetch(`${APP_URL}/api/auth/admin-login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "saran", password: "incorrect-test-password" }),
    });
    check("Admin login rejects invalid password with 401", badAdminRes.status === 401, `status=${badAdminRes.status}`);

    // 12. Realtime WebSocket subscription handshake check (timers table)
    const rtResult = await new Promise((resolve) => {
      const ch = anonSb
        .channel(`itest-rt-${runTag}`)
        .on("postgres_changes", { event: "UPDATE", schema: "public", table: "timers" }, () => {})
        .subscribe((status, err) => {
          if (status === "SUBSCRIBED") {
            setTimeout(() => {
              anonSb.removeChannel(ch);
              resolve({ ok: true, detail: status });
            }, 150);
          } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
            anonSb.removeChannel(ch);
            resolve({ ok: false, detail: err?.message || status });
          }
        });
      setTimeout(() => {
        anonSb.removeChannel(ch);
        resolve({ ok: false, detail: "timeout 12s" });
      }, 12000);
    });
    check("Supabase Realtime WebSocket subscribes to public.timers", rtResult.ok, rtResult.detail);
  } finally {
    await cleanup();
    console.log(`\nCleanup complete: removed ${createdUserIds.length} ephemeral test user(s) & ${uploadedPaths.length} test file(s).`);
  }

  console.log(`\nSUMMARY: ${passed} passed, ${failed} failed.`);
  process.exit(failed > 0 ? 1 : 0);
}

run().catch(async (err) => {
  console.error("Test crashed:", err.message || err);
  await cleanup();
  process.exit(1);
});
