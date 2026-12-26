/**
 * Safe Administrator Bootstrap Script for AI NOVATIVE – MEME MAKER
 * ----------------------------------------------------------------
 * Provisions the EXACT THREE fixed administrator identities in Supabase Auth
 * and public.admin_profiles without ever committing passwords in source code.
 *
 * Usage (after setting env vars locally, never commit them):
 *   $env:NEXT_PUBLIC_SUPABASE_URL="https://<ref>.supabase.co"
 *   $env:SUPABASE_SECRET_KEY="<secret-key>"
 *   $env:ADMIN_INITIAL_PASSWORD="<chosen-initial-password>"
 *   node scripts/seed-admins.mjs
 */

import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SECRET_KEY = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
const INITIAL_PASSWORD = process.env.ADMIN_INITIAL_PASSWORD;
const DOMAIN = process.env.NEXT_PUBLIC_ADMIN_EMAIL_DOMAIN || "admins.ainovative.local";

if (!SUPABASE_URL || !SECRET_KEY || !INITIAL_PASSWORD) {
  console.error(
    "Missing required env vars: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, and ADMIN_INITIAL_PASSWORD."
  );
  process.exit(1);
}

if (INITIAL_PASSWORD.length < 8) {
  console.error("ADMIN_INITIAL_PASSWORD must be at least 8 characters long.");
  process.exit(1);
}

const ADMINS = [
  { username: "saran", display_name: "Saran", role: "Lead Curator & Jury Chair" },
  { username: "anusha", display_name: "Anusha", role: "Creative Director & Judge" },
  { username: "varshika", display_name: "Varshika", role: "Operations Curator & Judge" },
];

const supabase = createClient(SUPABASE_URL, SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function run() {
  const { data: listed, error: listErr } = await supabase.auth.admin.listUsers({
    page: 1,
    perPage: 200,
  });
  if (listErr) throw listErr;

  for (const admin of ADMINS) {
    const email = `${admin.username}@${DOMAIN}`;
    let user = listed.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());

    if (!user) {
      const { data: created, error: createErr } = await supabase.auth.admin.createUser({
        email,
        password: INITIAL_PASSWORD,
        email_confirm: true,
        app_metadata: { role: "admin", admin_username: admin.username },
        user_metadata: { display_name: admin.display_name },
      });
      if (createErr) throw createErr;
      user = created.user;
      console.log(`Created Auth user for ${admin.display_name} (${email})`);
    } else {
      console.log(`Auth user already exists for ${admin.display_name} (${email})`);
    }

    const { error: profileErr } = await supabase.from("admins").upsert(
      {
        user_id: user.id,
        username: admin.username,
        display_name: admin.display_name,
        role: admin.role,
        is_active: true,
      },
      { onConflict: "user_id" }
    );
    if (profileErr) throw profileErr;
    console.log(`Upserted admins row for @${admin.username}`);
  }

  console.log("Done. All 3 fixed administrator accounts are ready.");
}

run().catch((err) => {
  console.error("Failed to seed admin accounts:", err.message || err);
  process.exit(1);
});
