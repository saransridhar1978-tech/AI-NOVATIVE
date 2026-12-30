import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatHMS, computeLeaderboard, exportLeaderboardToCsv, validateEmail, getEffectiveRoundState } from "../src/lib/utils.ts";
import {
  teamRegistrationSchema,
  judgeScoreSchema,
  adminUsernameSchema,
  passwordChangeSchema,
  timerUpdateSchema,
  submissionMetadataSchema,
  roundQuestionsSchema,
} from "../src/lib/validation/schemas.ts";
import {
  checkRateLimit,
  getCachedValue,
  invalidateCachePrefix,
  setCachedValue,
  withTransientRetry,
} from "../src/lib/supabase/resilience.ts";
import type { Team, ScoreBreakdown } from "../src/types/competition.ts";

describe("AI NOVATIVE – MEME MAKER Domain & Validation", () => {
  it("formats HH : MM : SS countdown cleanly", () => {
    const r = formatHMS(3665);
    assert.equal(r.formatted, "01 : 01 : 05");
    assert.equal(formatHMS(-10).formatted, "00 : 00 : 00");
  });

  it("enforces strictly 3 fixed admin usernames", () => {
    assert.equal(adminUsernameSchema.safeParse("saran").success, true);
    assert.equal(adminUsernameSchema.safeParse("anusha").success, true);
    assert.equal(adminUsernameSchema.safeParse("varshika").success, true);
    assert.equal(adminUsernameSchema.safeParse("intruder").success, false);
  });

  it("enforces 3-member team registration and password match", () => {
    const valid = teamRegistrationSchema.safeParse({
      teamCode: "AIN-204",
      name: "Pixel Royals",
      leaderName: "Aarav",
      member2Name: "Meera",
      member3Name: "Rohan",
      college: "Design Institute",
      email: "royals@college.edu",
      password: "StrongPassword123!",
      confirmPassword: "StrongPassword123!",
    });
    assert.equal(valid.success, true);

    const missingMember = teamRegistrationSchema.safeParse({
      teamCode: "AIN-205",
      name: "Duo Only",
      leaderName: "Aarav",
      member2Name: "Meera",
      member3Name: "",
      college: "Design Institute",
      email: "duo@college.edu",
      password: "StrongPassword123!",
      confirmPassword: "StrongPassword123!",
    });
    assert.equal(missingMember.success, false);

    const mismatch = teamRegistrationSchema.safeParse({
      teamCode: "AIN-206",
      name: "Mismatch",
      leaderName: "Aarav",
      member2Name: "Meera",
      member3Name: "Rohan",
      college: "Design Institute",
      email: "mismatch@college.edu",
      password: "PasswordOne!",
      confirmPassword: "PasswordTwo!",
    });
    assert.equal(mismatch.success, false);
  });

  it("rejects round numbers outside 1..3", () => {
    assert.equal(
      timerUpdateSchema.safeParse({ roundId: 4, action: "start" }).success,
      false
    );
    assert.equal(
      timerUpdateSchema.safeParse({ roundId: 3, action: "start" }).success,
      true
    );
  });

  it("validates judging criteria bounds 0..25", () => {
    const id = "11111111-1111-4111-8111-111111111111";
    assert.equal(
      judgeScoreSchema.safeParse({
        submissionId: id,
        teamId: id,
        roundId: 1,
        creativity: 25,
        humour: 24,
        relevance: 23,
        originality: 22,
        comments: "Strong framing",
      }).success,
      true
    );
    assert.equal(
      judgeScoreSchema.safeParse({
        submissionId: id,
        teamId: id,
        roundId: 1,
        creativity: 30,
        humour: 24,
        relevance: 23,
        originality: 22,
      }).success,
      false
    );
  });

  it("validates MIME types and 5 MB storage cap on submissions", () => {
    assert.equal(
      submissionMetadataSchema.safeParse({
        roundId: 1,
        questionId: "11111111-1111-4111-8111-111111111111",
        questionSlot: 1,
        title: "Clean Meme",
        fileName: "meme.webp",
        mimeType: "image/webp",
        fileSizeBytes: 240_000,
        storagePath: "uid/AIN1/round-1/q-1/meme.webp",
      }).success,
      true
    );
    assert.equal(
      submissionMetadataSchema.safeParse({
        roundId: 1,
        questionId: "11111111-1111-4111-8111-111111111111",
        questionSlot: 6,
        title: "Invalid Slot",
        fileName: "meme.webp",
        mimeType: "image/webp",
        fileSizeBytes: 240_000,
        storagePath: "uid/AIN1/round-1/q-6/meme.webp",
      }).success,
      false
    );
    assert.equal(
      submissionMetadataSchema.safeParse({
        roundId: 1,
        title: "Too Huge",
        fileName: "huge.png",
        mimeType: "image/png",
        fileSizeBytes: 9_000_000,
        storagePath: "uid/round-1/huge.png",
      }).success,
      false
    );
  });

  it("requires independent new password on rotation", () => {
    assert.equal(
      passwordChangeSchema.safeParse({
        currentPassword: "OldPassword1!",
        newPassword: "OldPassword1!",
        confirmPassword: "OldPassword1!",
      }).success,
      false
    );
  });

  it("ranks leaderboard accurately and escapes CSV fields", () => {
    const teams: Team[] = [
      {
        id: "T1",
        name: "Alpha",
        leaderName: "A",
        member2Name: "B",
        member3Name: "C",
        college: 'School of "Art"',
        email: "a@edu.org",
        registrationStatus: "active",
        loginStatus: "online",
        registeredAt: "",
        lastActiveAt: "",
        roundProgress: { 1: "shortlisted", 2: "shortlisted", 3: "winner" },
        unlockSeen: { 2: true, 3: true },
      },
      {
        id: "T2",
        name: "Beta",
        leaderName: "D",
        member2Name: "E",
        member3Name: "F",
        college: "Lab",
        email: "b@edu.org",
        registrationStatus: "active",
        loginStatus: "online",
        registeredAt: "",
        lastActiveAt: "",
        roundProgress: { 1: "shortlisted", 2: "submitted", 3: "locked" },
        unlockSeen: { 2: true, 3: false },
      },
    ];
    const scores: Record<string, ScoreBreakdown> = {
      S1: { submissionId: "S1", teamId: "T1", roundId: 1, creativity: 20, humour: 20, relevance: 20, originality: 20, total: 80, comments: "", scoredBy: "saran", updatedAt: "" },
      S2: { submissionId: "S2", teamId: "T2", roundId: 1, creativity: 22, humour: 22, relevance: 22, originality: 22, total: 88, comments: "", scoredBy: "anusha", updatedAt: "" },
    };
    const lb = computeLeaderboard(teams, scores, "T1");
    assert.equal(lb[0].team.id, "T1");
    assert.equal(lb[0].finalStatus, "Winner");
    const csv = exportLeaderboardToCsv(lb);
    assert.ok(csv.includes('"School of ""Art"""'));
    assert.equal(validateEmail("team@college.edu"), true);
    assert.equal(validateEmail("bad-email"), false);
  });

  it("caches public metadata, invalidates cleanly, rate-limits, and retries transient errors", async () => {
    setCachedValue("public:test", { ok: true }, 10_000);
    assert.deepEqual(getCachedValue("public:test"), { ok: true });
    invalidateCachePrefix("public:");
    assert.equal(getCachedValue("public:test"), null);

    const k = `unit-${Date.now()}`;
    assert.equal(checkRateLimit(k, 2, 10_000).allowed, true);
    assert.equal(checkRateLimit(k, 2, 10_000).allowed, true);
    assert.equal(checkRateLimit(k, 2, 10_000).allowed, false);

    let tries = 0;
    const val = await withTransientRetry(async () => {
      tries++;
      if (tries < 2) throw { status: 503, message: "temporarily unavailable" };
      return "recovered";
    }, 3, 10);
    assert.equal(val, "recovered");
    assert.equal(tries, 2);
  });

  it("enforces exact 5/3/2 question counts for publish and allows partial drafts", () => {
    assert.equal(
      roundQuestionsSchema.safeParse({
        roundId: 1,
        action: "publish",
        items: ["T1", "T2", "T3", "T4", "T5"],
      }).success,
      true
    );
    assert.equal(
      roundQuestionsSchema.safeParse({
        roundId: 1,
        action: "publish",
        items: ["T1", "T2", "T3", "T4"],
      }).success,
      false
    );
    assert.equal(
      roundQuestionsSchema.safeParse({
        roundId: 1,
        action: "publish",
        items: ["T1", "T2", "T3", "T4", ""],
      }).success,
      false
    );
    assert.equal(
      roundQuestionsSchema.safeParse({
        roundId: 1,
        action: "save_draft",
        items: ["T1", "", "T3", "", ""],
      }).success,
      true
    );
    assert.equal(
      roundQuestionsSchema.safeParse({
        roundId: 2,
        action: "publish",
        items: ["Q1", "Q2", "Q3"],
      }).success,
      true
    );
    assert.equal(
      roundQuestionsSchema.safeParse({
        roundId: 2,
        action: "save_draft",
        items: ["Q1", "Q2", "Q3", "Q4"],
      }).success,
      false
    );
    assert.equal(
      roundQuestionsSchema.safeParse({
        roundId: 3,
        action: "publish",
        items: ["F1", "F2"],
      }).success,
      true
    );
    assert.equal(
      roundQuestionsSchema.safeParse({
        roundId: 3,
        action: "publish",
        items: ["F1", "F2", "F3"],
      }).success,
      false
    );
  });

  it("derives authoritative round phase (not_started / open / closed) from server timer endsAt", () => {
    const now = 1_700_000_000_000;
    const ns = getEffectiveRoundState(
      { enabled: true, status: "open" },
      { status: "waiting", endsAt: null },
      now
    );
    assert.equal(ns.phase, "not_started");
    assert.equal(ns.canSubmit, false);

    const open = getEffectiveRoundState(
      { enabled: true, status: "open" },
      { status: "running", endsAt: now + 60_000 },
      now
    );
    assert.equal(open.phase, "open");
    assert.equal(open.canSubmit, true);

    const expired = getEffectiveRoundState(
      { enabled: true, status: "open" },
      { status: "running", endsAt: now },
      now
    );
    assert.equal(expired.phase, "closed");
    assert.equal(expired.canSubmit, false);
    assert.equal(expired.isExpired, true);
    assert.equal(expired.statusBanner, "ROUND ENDED – SUBMISSIONS CLOSED");

    const manualClosed = getEffectiveRoundState(
      { enabled: true, status: "closed" },
      { status: "completed", endsAt: now + 60_000 },
      now
    );
    assert.equal(manualClosed.phase, "closed");
    assert.equal(manualClosed.canSubmit, false);
  });
});
