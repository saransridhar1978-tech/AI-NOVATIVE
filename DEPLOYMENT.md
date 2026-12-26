# Deployment Readiness Guide — AI NOVATIVE – MEME MAKER

> **DO NOT DEPLOY YET.** This repository is configured for a future Vercel + Supabase deployment once explicitly authorized.

## 1. Connect Supabase (Free Plan — Mumbai `ap-south-1`)
1. Create a free-tier Supabase project in **Mumbai (`ap-south-1`)** (500 MB DB · 1 GB Storage · 5 GB uncached / 5 GB cached egress · 200 peak Realtime connections · 2M messages/mo).
2. Run database migrations via CLI or Supabase SQL Editor:
   - `supabase/migrations/20261226000001_initial_schema.sql` (exact 10 core tables: `teams`, `team_members`, `admins`, `rounds`, `submissions`, `shortlists`, `judging_scores`, `timers`, `leaderboard`, `activity_logs`, plus singleton `competition_settings`)
   - `supabase/migrations/20261226000002_rls_storage_realtime.sql` (RLS, 3 buckets: `team-memes`, `round-assets`, `website-assets`, atomic RPC, selective Realtime)
   - `supabase/seed.sql` (seeds exactly 3 rounds, 3 timers, singleton settings)
3. Or with CLI:
   ```bash
   npx supabase link --project-ref <YOUR_PROJECT_REF>
   npx supabase db push
   npx supabase db advisors
   ```

## 2. Provision the Three Fixed Admin Accounts (`saran`, `anusha`, `varshika`)
Run locally with env vars (never commit passwords):
```powershell
$env:NEXT_PUBLIC_SUPABASE_URL="https://<YOUR_PROJECT_REF>.supabase.co"
$env:SUPABASE_SECRET_KEY="<YOUR_SUPABASE_SECRET_KEY>"
$env:ADMIN_INITIAL_PASSWORD="<STRONG_TEMP_PASSWORD>"
node scripts/seed-admins.mjs
```
Each administrator should immediately rotate their own independent password in **Admin Portal → Admin Management → Change Own Password**.

## 3. Configure `.env.local` for Local Full-Stack Verification
Copy `.env.example` to `.env.local` and supply:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SECRET_KEY` (server-only, never prefix with `NEXT_PUBLIC_`)

Once present, the app automatically switches from local preview mode to live Supabase Auth, PostgreSQL, Private Storage (`meme-submissions` with WebP compression), and Selective Realtime!

## 4. Future Vercel Deployment Checklist (Only When Authorized)
- [ ] Push clean repository (verify `.env.local` is ignored by `.gitignore`)
- [ ] Import repo in Vercel (uses prepared `vercel.json` and security headers in `next.config.ts`)
- [ ] Add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, and `NEXT_PUBLIC_ADMIN_EMAIL_DOMAIN` in Vercel Environment Variables
- [ ] Add the production URL to Supabase Auth → URL Configuration (`Site URL` and `Redirect URLs`)
- [ ] Verify `/api/health` returns `{ "ok": true, "mode": "supabase", "roundsConfigured": 3 }`
