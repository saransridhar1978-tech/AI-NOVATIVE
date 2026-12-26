-- AI NOVATIVE – MEME MAKER
-- Migration 001: Exact 10 Core Relational Tables (+ singleton settings)
-- Target Region: Mumbai (ap-south-1) · Supabase Free Plan (500 MB DB / 1 GB Storage / 200 Realtime)

create extension if not exists pgcrypto;

-- Non-exposed schema for SECURITY DEFINER helpers and triggers
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := timezone('utc', now());
  return new;
end;
$$;

-- ============================================================
-- 1. ADMINS (Strictly 3 fixed curator identities)
-- ============================================================
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (username in ('saran', 'anusha', 'varshika')),
  display_name text not null check (display_name in ('Saran', 'Anusha', 'Varshika')),
  role text not null default 'Competition Curator',
  is_active boolean not null default true,
  must_change_password boolean not null default true,
  password_changed_at timestamptz,
  last_login_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create trigger trg_admins_updated_at
  before update on public.admins
  for each row execute function private.touch_updated_at();

-- ============================================================
-- 2. TEAMS (Each team linked to Auth user + exactly 3 members in team_members)
-- ============================================================
create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  team_code text not null unique check (team_code ~ '^[A-Z0-9_-]{3,20}$'),
  name text not null check (char_length(trim(name)) between 2 and 80),
  leader_name text not null check (char_length(trim(leader_name)) between 2 and 80),
  member_2_name text not null check (char_length(trim(member_2_name)) between 2 and 80),
  member_3_name text not null check (char_length(trim(member_3_name)) between 2 and 80),
  college text not null check (char_length(trim(college)) between 2 and 120),
  email text not null unique check (position('@' in email) > 1),
  registration_status text not null default 'active' check (registration_status in ('active', 'disabled')),
  login_status text not null default 'offline' check (login_status in ('online', 'offline')),
  last_active_at timestamptz not null default timezone('utc', now()),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_teams_user_id on public.teams (user_id);
create index if not exists idx_teams_status_created on public.teams (registration_status, login_status, created_at desc);
create index if not exists idx_teams_college on public.teams (college);

create trigger trg_teams_updated_at
  before update on public.teams
  for each row execute function private.touch_updated_at();

-- ============================================================
-- 3. TEAM_MEMBERS (Normalized strictly 3 member rows per team)
-- ============================================================
create table if not exists public.team_members (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  member_slot smallint not null check (member_slot in (1, 2, 3)),
  full_name text not null check (char_length(trim(full_name)) between 2 and 80),
  member_role text not null check (member_role in ('leader', 'member')),
  created_at timestamptz not null default timezone('utc', now()),
  unique (team_id, member_slot)
);

create index if not exists idx_team_members_team_id on public.team_members (team_id);

-- ============================================================
-- 4. ROUNDS (EXACTLY THREE MAIN COMPETITION ROUNDS)
-- ============================================================
create table if not exists public.rounds (
  id smallint primary key check (id in (1, 2, 3)),
  code text not null unique,
  title text not null,
  subtitle text not null,
  theme_description text not null,
  artwork_path text not null,
  artwork_caption text not null default '',
  status text not null default 'open' check (status in ('open', 'closed', 'disabled')),
  enabled boolean not null default true,
  instructions text not null,
  deadline_at timestamptz,
  max_file_size_mb smallint not null default 5 check (max_file_size_mb between 1 and 10),
  accepted_formats text[] not null default array['image/jpeg', 'image/png', 'image/webp'],
  updated_at timestamptz not null default timezone('utc', now())
);

create trigger trg_rounds_updated_at
  before update on public.rounds
  for each row execute function private.touch_updated_at();

-- ============================================================
-- 5. TIMERS (Server-authoritative round countdowns)
-- ============================================================
create table if not exists public.timers (
  round_id smallint primary key references public.rounds (id) on delete cascade check (round_id in (1, 2, 3)),
  duration_seconds integer not null check (duration_seconds between 10 and 86400),
  remaining_seconds integer not null check (remaining_seconds >= 0),
  status text not null default 'waiting' check (status in ('waiting', 'running', 'paused', 'completed')),
  last_started_at timestamptz,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default timezone('utc', now()),
  constraint chk_remaining_lte_duration check (remaining_seconds <= duration_seconds)
);

create index if not exists idx_timers_updated_by on public.timers (updated_by);

create trigger trg_timers_updated_at
  before update on public.timers
  for each row execute function private.touch_updated_at();

-- ============================================================
-- 6. SHORTLISTS (Round eligibility, shortlist decisions & unlock tracking)
-- ============================================================
create table if not exists public.shortlists (
  team_id uuid not null references public.teams (id) on delete cascade,
  round_id smallint not null references public.rounds (id) on delete cascade check (round_id in (1, 2, 3)),
  status text not null check (status in ('locked', 'eligible', 'submitted', 'shortlisted', 'rejected', 'finalist', 'winner')),
  unlock_seen boolean not null default false,
  unlocked_at timestamptz,
  decided_by uuid references auth.users (id) on delete set null,
  decided_at timestamptz,
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (team_id, round_id)
);

create index if not exists idx_shortlists_team_id on public.shortlists (team_id);
create index if not exists idx_shortlists_round_status on public.shortlists (round_id, status);
create index if not exists idx_shortlists_decided_by on public.shortlists (decided_by);

create trigger trg_shortlists_updated_at
  before update on public.shortlists
  for each row execute function private.touch_updated_at();

-- ============================================================
-- 7. SUBMISSIONS (One active meme per team per round, supports replacement)
-- ============================================================
create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  round_id smallint not null references public.rounds (id) on delete cascade check (round_id in (1, 2, 3)),
  title text not null check (char_length(trim(title)) between 1 and 140),
  caption text check (caption is null or char_length(caption) <= 600),
  storage_path text not null,
  file_name text not null,
  mime_type text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp')),
  file_size_bytes integer not null check (file_size_bytes > 0 and file_size_bytes <= 5242880),
  status text not null default 'pending' check (status in ('pending', 'approved', 'shortlisted', 'rejected')),
  submitted_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (team_id, round_id)
);

create index if not exists idx_submissions_team_id on public.submissions (team_id);
create index if not exists idx_submissions_round_status_time on public.submissions (round_id, status, submitted_at desc);
create index if not exists idx_submissions_pending on public.submissions (submitted_at desc) where status = 'pending';

create trigger trg_submissions_updated_at
  before update on public.submissions
  for each row execute function private.touch_updated_at();

-- ============================================================
-- 8. JUDGING_SCORES (Auto-computed total out of 100)
-- ============================================================
create table if not exists public.judging_scores (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null unique references public.submissions (id) on delete cascade,
  team_id uuid not null references public.teams (id) on delete cascade,
  round_id smallint not null references public.rounds (id) on delete cascade check (round_id in (1, 2, 3)),
  creativity smallint not null check (creativity between 0 and 25),
  humour smallint not null check (humour between 0 and 25),
  relevance smallint not null check (relevance between 0 and 25),
  originality smallint not null check (originality between 0 and 25),
  total smallint generated always as (creativity + humour + relevance + originality) stored,
  comments text not null default '' check (char_length(comments) <= 1000),
  scored_by uuid references auth.users (id) on delete set null,
  scored_by_username text not null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_judging_scores_submission_id on public.judging_scores (submission_id);
create index if not exists idx_judging_scores_team_round on public.judging_scores (team_id, round_id);
create index if not exists idx_judging_scores_scored_by on public.judging_scores (scored_by);
create index if not exists idx_judging_scores_round_total on public.judging_scores (round_id, total desc);

create trigger trg_judging_scores_updated_at
  before update on public.judging_scores
  for each row execute function private.touch_updated_at();

-- ============================================================
-- 9. LEADERBOARD (Materialized relational table synced automatically by trigger)
--    Zero PII exposed (no emails or member names) — ultra-fast for 200 concurrent readers
-- ============================================================
create table if not exists public.leaderboard (
  team_id uuid primary key references public.teams (id) on delete cascade,
  team_code text not null,
  team_name text not null,
  college text not null,
  round_1_score smallint,
  round_2_score smallint,
  round_3_score smallint,
  total_score integer not null default 0,
  final_status text not null default 'Active' check (final_status in ('Winner', 'Finalist', 'Shortlisted', 'Active', 'Completed', 'Disabled')),
  is_published boolean not null default false,
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_leaderboard_ranking on public.leaderboard (total_score desc, round_3_score desc nulls last);
create index if not exists idx_leaderboard_published on public.leaderboard (is_published, total_score desc);

-- ============================================================
-- 10. ACTIVITY_LOGS (Indexed chronological audit trail)
-- ============================================================
create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('auth', 'registration', 'submission', 'round', 'shortlist', 'judging', 'timer', 'results', 'admin')),
  actor_name text not null,
  actor_role text not null check (actor_role in ('participant', 'admin', 'system')),
  actor_user_id uuid references auth.users (id) on delete set null,
  team_id uuid references public.teams (id) on delete set null,
  round_id smallint check (round_id is null or round_id in (1, 2, 3)),
  message text not null check (char_length(trim(message)) > 0),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_activity_created_desc on public.activity_logs (created_at desc);
create index if not exists idx_activity_category_created on public.activity_logs (category, created_at desc);
create index if not exists idx_activity_team_created on public.activity_logs (team_id, created_at desc);
create index if not exists idx_activity_actor_user_id on public.activity_logs (actor_user_id);

-- Singleton operational settings row (results publication, winner, announcement banner)
create table if not exists public.competition_settings (
  id smallint primary key default 1 check (id = 1),
  results_published boolean not null default false,
  winner_team_id uuid references public.teams (id) on delete set null,
  active_broadcast_round smallint not null default 1 check (active_broadcast_round in (1, 2, 3)),
  announcement_banner text not null default 'Round 1 is live. Submit your original meme before the crystal timer expires to qualify for Round 2 shortlisting.',
  platform_tagline text not null default 'AI NOVATIVE – MEME MAKER',
  reduced_motion_default boolean not null default false,
  particles_default boolean not null default true,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_settings_winner_team_id on public.competition_settings (winner_team_id);

create trigger trg_settings_updated_at
  before update on public.competition_settings
  for each row execute function private.touch_updated_at();

-- ============================================================
-- TRIGGER HELPERS: Initialize 3 team_members, 3 shortlists, & sync leaderboard
-- ============================================================
create or replace function private.refresh_leaderboard_row(p_team_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team record;
  v_r1 smallint;
  v_r2 smallint;
  v_r3 smallint;
  v_r2_status text;
  v_r3_status text;
  v_published boolean := false;
  v_winner uuid := null;
  v_final_status text := 'Active';
begin
  select id, team_code, name, college, registration_status
  into v_team from public.teams where id = p_team_id;
  if v_team.id is null then return; end if;

  select results_published, winner_team_id into v_published, v_winner
  from public.competition_settings where id = 1;

  select
    max(case when round_id = 1 then total end),
    max(case when round_id = 2 then total end),
    max(case when round_id = 3 then total end)
  into v_r1, v_r2, v_r3
  from public.judging_scores where team_id = p_team_id;

  select
    max(case when round_id = 2 then status end),
    max(case when round_id = 3 then status end)
  into v_r2_status, v_r3_status
  from public.shortlists where team_id = p_team_id;

  if v_winner = p_team_id or v_r3_status = 'winner' then
    v_final_status := 'Winner';
  elsif v_team.registration_status = 'disabled' then
    v_final_status := 'Disabled';
  elsif v_r3_status in ('submitted', 'finalist') or v_r3 is not null then
    v_final_status := 'Finalist';
  elsif v_r2_status = 'shortlisted' or v_r3_status = 'eligible' then
    v_final_status := 'Shortlisted';
  end if;

  insert into public.leaderboard (
    team_id, team_code, team_name, college,
    round_1_score, round_2_score, round_3_score, total_score,
    final_status, is_published, updated_at
  )
  values (
    v_team.id, v_team.team_code, v_team.name, v_team.college,
    v_r1, v_r2, v_r3, coalesce(v_r1, 0) + coalesce(v_r2, 0) + coalesce(v_r3, 0),
    v_final_status, coalesce(v_published, false), timezone('utc', now())
  )
  on conflict (team_id) do update set
    team_code = excluded.team_code,
    team_name = excluded.team_name,
    college = excluded.college,
    round_1_score = excluded.round_1_score,
    round_2_score = excluded.round_2_score,
    round_3_score = excluded.round_3_score,
    total_score = excluded.total_score,
    final_status = excluded.final_status,
    is_published = excluded.is_published,
    updated_at = timezone('utc', now());
end;
$$;

revoke execute on function private.refresh_leaderboard_row(uuid) from public, anon, authenticated;

create or replace function private.initialize_new_team()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Strictly 3 member rows
  insert into public.team_members (team_id, member_slot, full_name, member_role)
  values
    (new.id, 1, new.leader_name, 'leader'),
    (new.id, 2, new.member_2_name, 'member'),
    (new.id, 3, new.member_3_name, 'member')
  on conflict (team_id, member_slot) do nothing;

  -- Strictly 3 round shortlist rows (Round 1 eligible; Rounds 2 & 3 locked until shortlisted)
  insert into public.shortlists (team_id, round_id, status, unlock_seen, unlocked_at)
  values
    (new.id, 1, 'eligible', true, timezone('utc', now())),
    (new.id, 2, 'locked', false, null),
    (new.id, 3, 'locked', false, null)
  on conflict (team_id, round_id) do nothing;

  perform private.refresh_leaderboard_row(new.id);
  return new;
end;
$$;

revoke execute on function private.initialize_new_team() from public, anon, authenticated;

drop trigger if exists trg_teams_init on public.teams;
create trigger trg_teams_init
  after insert on public.teams
  for each row execute function private.initialize_new_team();

create or replace function private.trg_sync_lb_from_score()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.refresh_leaderboard_row(coalesce(new.team_id, old.team_id));
  return coalesce(new, old);
end;
$$;

revoke execute on function private.trg_sync_lb_from_score() from public, anon, authenticated;

drop trigger if exists trg_scores_sync_lb on public.judging_scores;
create trigger trg_scores_sync_lb
  after insert or update or delete on public.judging_scores
  for each row execute function private.trg_sync_lb_from_score();

drop trigger if exists trg_shortlists_sync_lb on public.shortlists;
create trigger trg_shortlists_sync_lb
  after insert or update on public.shortlists
  for each row execute function private.trg_sync_lb_from_score();

create or replace function private.trg_sync_lb_published()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.leaderboard
  set is_published = new.results_published,
      updated_at = timezone('utc', now());
  if new.winner_team_id is distinct from old.winner_team_id then
    if old.winner_team_id is not null then
      perform private.refresh_leaderboard_row(old.winner_team_id);
    end if;
    if new.winner_team_id is not null then
      perform private.refresh_leaderboard_row(new.winner_team_id);
    end if;
  end if;
  return new;
end;
$$;

revoke execute on function private.trg_sync_lb_published() from public, anon, authenticated;

drop trigger if exists trg_settings_sync_lb on public.competition_settings;
create trigger trg_settings_sync_lb
  after update on public.competition_settings
  for each row execute function private.trg_sync_lb_published();
