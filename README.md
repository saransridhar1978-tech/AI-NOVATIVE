# AI NOVATIVE – MEME MAKER

Full-stack three-round meme competition platform featuring a luxury crystal 3D interface, **Next.js App Router**, **Supabase** (PostgreSQL + Auth + RLS + Private Storage + Selective Realtime), **Zod** validation, client-side WebP compression, and **Vercel-ready** configuration (not deployed).

## Brand & Colour Palette
- **Official Name:** AI NOVATIVE – MEME MAKER
- **Strict Three-Colour Palette:** Charcoal (`#2C2830`), Dusty Purple (`#6B587C`), and Gold (`#F3BF4C`)

## Architecture
- **Frontend:** Next.js 15, React 19, TypeScript, Tailwind CSS v4, Framer Motion, Three.js, Lucide Icons
- **Database & Security:** `supabase/migrations/` (9 RLS-protected tables, `private` security schema, atomic shortlist RPC, `security_invoker` leaderboard view, private 5 MB Storage bucket, selective Realtime)
- **API Layer:** `src/app/api/**` (Zod-validated Auth, Registration, Submissions, Rounds, Timers, Teams, Shortlisting, Scores, Settings, Health)
- **Dual Mode:** Runs in live Supabase mode when `.env.local` is configured, and falls back gracefully to browser-local preview mode until Supabase credentials are attached.

## Fixed Administrator Identities
- **Saran** (`saran`)
- **Anusha** (`anusha`)
- **Varshika** (`varshika`)

No passwords are hardcoded in source code or SQL migrations. Provision them securely via `scripts/seed-admins.mjs` using environment variables.

## Scripts
```bash
npm run dev        # Local development server
npm run typecheck  # TypeScript check
npm run test:unit  # Domain & Zod validation tests
npm run build      # Local production build check (no deployment)
```

See [DEPLOYMENT.md](./DEPLOYMENT.md) for Supabase setup and future deployment steps.
