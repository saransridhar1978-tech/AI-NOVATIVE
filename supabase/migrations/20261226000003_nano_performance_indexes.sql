-- AI NOVATIVE – MEME MAKER
-- Migration 003: Supabase Nano Compute Performance Indexes & Statistics
-- Safe, additive-only migration (does not drop or modify any existing data).
-- Optimized for 0.5 GB RAM / shared CPU / 100-200 concurrent participants.

-- Partial indexes powering private.is_admin() and private.current_team_id() on EVERY RLS check
create index if not exists idx_admins_active_user
  on public.admins (user_id)
  where is_active = true;

create index if not exists idx_teams_active_user
  on public.teams (user_id, id)
  where registration_status = 'active';

-- Case-insensitive lookup indexes for auth/registration uniqueness checks
create index if not exists idx_teams_email_lower
  on public.teams (lower(email));

create index if not exists idx_teams_code_upper
  on public.teams (upper(team_code));

-- Fast scoped lookups for participant dashboard & submission eligibility guards
create index if not exists idx_shortlists_team_round_status
  on public.shortlists (team_id, round_id, status);

create index if not exists idx_submissions_team_round_submitted
  on public.submissions (team_id, round_id, submitted_at desc);

create index if not exists idx_submissions_round_submitted
  on public.submissions (round_id, submitted_at desc);

-- Covering partial index for zero-PII published leaderboard queries (200 concurrent readers)
create index if not exists idx_leaderboard_published_rank
  on public.leaderboard (total_score desc, round_3_score desc nulls last)
  include (team_id, team_code, team_name, college, round_1_score, round_2_score, final_status)
  where is_published = true;

-- Fast admin storage usage aggregation without scanning full submission rows
create index if not exists idx_submissions_round_bytes
  on public.submissions (round_id, file_size_bytes);

-- Refresh planner statistics after index creation
analyze public.admins;
analyze public.teams;
analyze public.team_members;
analyze public.rounds;
analyze public.timers;
analyze public.shortlists;
analyze public.submissions;
analyze public.judging_scores;
analyze public.leaderboard;
analyze public.activity_logs;
analyze public.competition_settings;
