-- AI NOVATIVE – MEME MAKER
-- Migration 007: Authoritative Server-Side Round Start/Close, Persistent ends_at,
-- Automatic Expiration Enforcement & Admin Override of Shortlist Restriction.
-- Safe, additive migration: preserves EVERY existing table, row, shortlist, submission, and score.

alter table public.timers
  add column if not exists started_at timestamptz,
  add column if not exists ends_at timestamptz;

create index if not exists idx_timers_running_ends_at
  on public.timers (ends_at)
  where status = 'running' and ends_at is not null;

-- ============================================================
-- 1. UPDATE RLS: Admin round-opening decision is authoritative (no shortlist lock).
--    Submissions strictly require round open + timer running + now() < ends_at.
--    Draft questions remain 100% hidden from participants; disabled teams see 0.
-- ============================================================
drop policy if exists round_questions_select_admin_or_published on public.round_questions;
create policy round_questions_select_admin_or_published
  on public.round_questions for select to authenticated
  using (
    (select private.is_admin())
    or (
      status = 'published'
      and (select private.current_team_id()) is not null
    )
  );

drop policy if exists submissions_insert_eligible_owner on public.submissions;
create policy submissions_insert_eligible_owner
  on public.submissions for insert to authenticated
  with check (
    (select private.is_admin())
    or (
      team_id = (select private.current_team_id())
      and exists (
        select 1
        from public.rounds r
        join public.timers t on t.round_id = r.id
        where r.id = submissions.round_id
          and r.enabled = true
          and r.status = 'open'
          and t.status = 'running'
          and t.ends_at is not null
          and timezone('utc', now()) < t.ends_at
      )
    )
  );

drop policy if exists submissions_update_owner_or_admin on public.submissions;
create policy submissions_update_owner_or_admin
  on public.submissions for update to authenticated
  using (team_id = (select private.current_team_id()) or (select private.is_admin()))
  with check (
    (select private.is_admin())
    or (
      team_id = (select private.current_team_id())
      and exists (
        select 1
        from public.rounds r
        join public.timers t on t.round_id = r.id
        where r.id = submissions.round_id
          and r.enabled = true
          and r.status = 'open'
          and t.status = 'running'
          and t.ends_at is not null
          and timezone('utc', now()) < t.ends_at
      )
    )
  );

-- ============================================================
-- 2. ATOMIC ADMIN RPCS: START ROUND & CLOSE ROUND (SECURITY INVOKER)
-- ============================================================
create or replace function public.start_round(
  p_round_id smallint,
  p_duration_seconds integer default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_admin_id uuid := (select auth.uid());
  v_admin_display text;
  v_now timestamptz := timezone('utc', now());
  v_duration integer;
  v_ends_at timestamptz;
begin
  if not (select private.is_admin()) then
    raise exception 'Forbidden: administrator privilege required.';
  end if;
  if p_round_id not in (1, 2, 3) then
    raise exception 'Invalid round id.';
  end if;

  if p_duration_seconds is not null then
    if p_duration_seconds < 10 or p_duration_seconds > 86400 then
      raise exception 'Timer duration must be between 10 seconds and 24 hours.';
    end if;
    v_duration := p_duration_seconds;
  else
    select duration_seconds into v_duration
    from public.timers
    where round_id = p_round_id;
    v_duration := coalesce(v_duration, 1800);
  end if;

  v_ends_at := v_now + make_interval(secs => v_duration);

  update public.timers
  set duration_seconds = v_duration,
      remaining_seconds = v_duration,
      status = 'running',
      started_at = v_now,
      last_started_at = v_now,
      ends_at = v_ends_at,
      updated_by = v_admin_id
  where round_id = p_round_id;

  update public.rounds
  set status = 'open',
      enabled = true
  where id = p_round_id;

  update public.competition_settings
  set active_broadcast_round = p_round_id,
      updated_by = v_admin_id
  where id = 1;

  select display_name into v_admin_display
  from public.admins
  where user_id = v_admin_id;

  insert into public.activity_logs (category, actor_name, actor_role, actor_user_id, round_id, message)
  values (
    'round',
    coalesce(v_admin_display, 'Admin'),
    'admin',
    v_admin_id,
    p_round_id,
    format('Started Round %s (%s min timer) — open to all registered teams.', p_round_id, round(v_duration / 60.0, 1))
  );

  return jsonb_build_object(
    'round_id', p_round_id,
    'status', 'running',
    'duration_seconds', v_duration,
    'started_at', v_now,
    'ends_at', v_ends_at
  );
end;
$$;

revoke execute on function public.start_round(smallint, integer) from public, anon;
grant execute on function public.start_round(smallint, integer) to authenticated;

create or replace function public.close_round(
  p_round_id smallint
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_admin_id uuid := (select auth.uid());
  v_admin_display text;
  v_now timestamptz := timezone('utc', now());
begin
  if not (select private.is_admin()) then
    raise exception 'Forbidden: administrator privilege required.';
  end if;
  if p_round_id not in (1, 2, 3) then
    raise exception 'Invalid round id.';
  end if;

  update public.rounds
  set status = 'closed'
  where id = p_round_id;

  update public.timers
  set status = 'completed',
      remaining_seconds = 0,
      last_started_at = null,
      ends_at = case when ends_at is not null and ends_at < v_now then ends_at else v_now end,
      updated_by = v_admin_id
  where round_id = p_round_id;

  select display_name into v_admin_display
  from public.admins
  where user_id = v_admin_id;

  insert into public.activity_logs (category, actor_name, actor_role, actor_user_id, round_id, message)
  values (
    'round',
    coalesce(v_admin_display, 'Admin'),
    'admin',
    v_admin_id,
    p_round_id,
    format('Manually closed Round %s — submissions closed, existing entries preserved.', p_round_id)
  );

  return jsonb_build_object(
    'round_id', p_round_id,
    'round_status', 'closed',
    'timer_status', 'completed',
    'closed_at', v_now
  );
end;
$$;

revoke execute on function public.close_round(smallint) from public, anon;
grant execute on function public.close_round(smallint) to authenticated;

-- Internal background expiration helper (non-exposed private schema only)
create or replace function private.sync_expired_rounds()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := timezone('utc', now());
  v_row record;
  v_count integer := 0;
begin
  for v_row in
    select round_id
    from public.timers
    where status = 'running'
      and ends_at is not null
      and ends_at <= v_now
    for update skip locked
  loop
    update public.timers
    set status = 'completed',
        remaining_seconds = 0,
        last_started_at = null
    where round_id = v_row.round_id
      and status = 'running';

    update public.rounds
    set status = 'closed'
    where id = v_row.round_id
      and status <> 'closed';

    insert into public.activity_logs (category, actor_name, actor_role, round_id, message)
    values (
      'timer',
      'System Timer',
      'system',
      v_row.round_id,
      format('Round %s timer reached zero — round automatically closed.', v_row.round_id)
    );

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

revoke execute on function private.sync_expired_rounds() from public, anon, authenticated;
grant execute on function private.sync_expired_rounds() to service_role;

-- Schedule automatic background sweep every minute if pg_cron is already enabled
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    begin
      perform cron.unschedule('ainovative-expire-rounds');
    exception when others then null;
    end;
    perform cron.schedule(
      'ainovative-expire-rounds',
      '* * * * *',
      'select private.sync_expired_rounds();'
    );
  end if;
end $$;
