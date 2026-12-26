-- AI NOVATIVE – MEME MAKER
-- Migration 002: Row Level Security, 3 Storage Buckets, Atomic RPCs, and Selective Realtime

-- ============================================================
-- 1. PRIVATE AUTH HELPERS (Never trust user_metadata!)
-- ============================================================
create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admins a
    where a.user_id = (select auth.uid())
      and a.is_active = true
  );
$$;

create or replace function private.current_team_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select t.id from public.teams t
  where t.user_id = (select auth.uid())
    and t.registration_status = 'active'
  limit 1;
$$;

revoke execute on function private.is_admin() from public, anon;
revoke execute on function private.current_team_id() from public, anon;
grant usage on schema private to authenticated, service_role;
grant execute on function private.is_admin() to authenticated, service_role;
grant execute on function private.current_team_id() to authenticated, service_role;

-- ============================================================
-- 2. ENABLE RLS ON ALL 10 CORE TABLES + SETTINGS
-- ============================================================
alter table public.admins enable row level security;
alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.rounds enable row level security;
alter table public.timers enable row level security;
alter table public.shortlists enable row level security;
alter table public.submissions enable row level security;
alter table public.judging_scores enable row level security;
alter table public.leaderboard enable row level security;
alter table public.activity_logs enable row level security;
alter table public.competition_settings enable row level security;

revoke all on all tables in schema public from public, anon, authenticated;

grant select on public.rounds, public.timers, public.competition_settings to anon, authenticated;
grant select, update on public.admins to authenticated;
grant select, insert, update on public.teams to authenticated;
grant select on public.team_members to authenticated;
grant select, update on public.shortlists to authenticated;
grant select, insert, update, delete on public.submissions to authenticated;
grant select, insert, update, delete on public.judging_scores to authenticated;
grant select on public.leaderboard to authenticated;
grant select, insert on public.activity_logs to authenticated;
grant update on public.rounds, public.timers, public.competition_settings to authenticated;

-- ============================================================
-- 3. RLS POLICIES (TO authenticated/anon + SELECT-wrapped auth.uid())
-- ============================================================

-- admins
create policy admins_select_self_or_admin
  on public.admins for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));

create policy admins_update_self_only
  on public.admins for update to authenticated
  using (user_id = (select auth.uid()) and is_active = true)
  with check (user_id = (select auth.uid()) and is_active = true);

-- teams
create policy teams_select_own_or_admin
  on public.teams for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));

create policy teams_insert_self_registration
  on public.teams for insert to authenticated
  with check (user_id = (select auth.uid()) and registration_status = 'active');

create policy teams_update_own_or_admin
  on public.teams for update to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()))
  with check (user_id = (select auth.uid()) or (select private.is_admin()));

-- team_members
create policy team_members_select_own_or_admin
  on public.team_members for select to authenticated
  using (team_id = (select private.current_team_id()) or (select private.is_admin()));

-- rounds
create policy rounds_select_public on public.rounds for select to anon, authenticated using (true);
create policy rounds_update_admin_only on public.rounds for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- timers
create policy timers_select_public on public.timers for select to anon, authenticated using (true);
create policy timers_update_admin_only on public.timers for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- shortlists
create policy shortlists_select_own_or_admin
  on public.shortlists for select to authenticated
  using (team_id = (select private.current_team_id()) or (select private.is_admin()));

create policy shortlists_update_own_seen_or_admin
  on public.shortlists for update to authenticated
  using (team_id = (select private.current_team_id()) or (select private.is_admin()))
  with check (team_id = (select private.current_team_id()) or (select private.is_admin()));

-- submissions (strictly checks round open & team shortlisted/eligible)
create policy submissions_select_own_or_admin
  on public.submissions for select to authenticated
  using (team_id = (select private.current_team_id()) or (select private.is_admin()));

create policy submissions_insert_eligible_owner
  on public.submissions for insert to authenticated
  with check (
    (select private.is_admin())
    or (
      team_id = (select private.current_team_id())
      and exists (
        select 1 from public.rounds r
        where r.id = submissions.round_id and r.enabled = true and r.status = 'open'
      )
      and exists (
        select 1 from public.shortlists sl
        where sl.team_id = submissions.team_id
          and sl.round_id = submissions.round_id
          and sl.status in ('eligible', 'submitted')
      )
    )
  );

create policy submissions_update_owner_or_admin
  on public.submissions for update to authenticated
  using (team_id = (select private.current_team_id()) or (select private.is_admin()))
  with check (
    (select private.is_admin())
    or (
      team_id = (select private.current_team_id())
      and exists (
        select 1 from public.rounds r
        where r.id = submissions.round_id and r.enabled = true and r.status = 'open'
      )
    )
  );

create policy submissions_delete_admin_only
  on public.submissions for delete to authenticated
  using ((select private.is_admin()));

-- judging_scores
create policy judging_scores_select_admin_or_own_published
  on public.judging_scores for select to authenticated
  using (
    (select private.is_admin())
    or (
      team_id = (select private.current_team_id())
      and exists (select 1 from public.competition_settings cs where cs.id = 1 and cs.results_published = true)
    )
  );

create policy judging_scores_insert_admin_only on public.judging_scores for insert to authenticated
  with check ((select private.is_admin()));
create policy judging_scores_update_admin_only on public.judging_scores for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy judging_scores_delete_admin_only on public.judging_scores for delete to authenticated
  using ((select private.is_admin()));

-- leaderboard (sanitized zero-PII table)
create policy leaderboard_select_admin_or_published
  on public.leaderboard for select to authenticated
  using ((select private.is_admin()) or is_published = true);

-- competition_settings
create policy settings_select_public on public.competition_settings for select to anon, authenticated using (true);
create policy settings_update_admin_only on public.competition_settings for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- activity_logs
create policy activity_select_admin_or_own_team
  on public.activity_logs for select to authenticated
  using ((select private.is_admin()) or team_id = (select private.current_team_id()));

create policy activity_insert_authenticated_scoped
  on public.activity_logs for insert to authenticated
  with check (
    (select private.is_admin())
    or (
      actor_role = 'participant'
      and actor_user_id = (select auth.uid())
      and team_id = (select private.current_team_id())
    )
  );

-- ============================================================
-- 4. TAMPER-GUARD TRIGGERS (Participants can never self-shortlist or unlock)
-- ============================================================
create or replace function private.guard_shortlists_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select private.is_admin()) then
    if new.status <> old.status
       or new.round_id <> old.round_id
       or new.team_id <> old.team_id
       or new.unlocked_at is distinct from old.unlocked_at
       or new.decided_by is distinct from old.decided_by
       or new.decided_at is distinct from old.decided_at then
      raise exception 'Only administrators can change shortlist or unlock status.';
    end if;
  end if;
  return new;
end;
$$;

revoke execute on function private.guard_shortlists_update() from public, anon, authenticated;

drop trigger if exists trg_guard_shortlists_update on public.shortlists;
create trigger trg_guard_shortlists_update
  before update on public.shortlists
  for each row execute function private.guard_shortlists_update();

create or replace function private.sync_submission_shortlist()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Submission alone marks current round 'submitted' and NEVER unlocks next round!
  update public.shortlists
  set status = case when status in ('shortlisted', 'finalist', 'winner') then status else 'submitted' end,
      updated_at = timezone('utc', now())
  where team_id = new.team_id and round_id = new.round_id;
  return new;
end;
$$;

revoke execute on function private.sync_submission_shortlist() from public, anon, authenticated;

drop trigger if exists trg_sync_submission_shortlist on public.submissions;
create trigger trg_sync_submission_shortlist
  after insert or update on public.submissions
  for each row execute function private.sync_submission_shortlist();

create or replace function private.guard_admin_self_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.user_id <> old.user_id
     or new.username <> old.username
     or new.display_name <> old.display_name
     or new.is_active <> old.is_active then
    raise exception 'Immutable administrator identity fields cannot be modified.';
  end if;
  return new;
end;
$$;

revoke execute on function private.guard_admin_self_update() from public, anon, authenticated;

drop trigger if exists trg_guard_admin_update on public.admins;
create trigger trg_guard_admin_update
  before update on public.admins
  for each row execute function private.guard_admin_self_update();

create or replace function private.guard_team_self_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select private.is_admin()) then
    if new.registration_status <> old.registration_status
       or new.team_code <> old.team_code
       or new.user_id <> old.user_id then
      raise exception 'Only administrators can change team registration status or code.';
    end if;
  end if;
  return new;
end;
$$;

revoke execute on function private.guard_team_self_update() from public, anon, authenticated;

drop trigger if exists trg_guard_team_update on public.teams;
create trigger trg_guard_team_update
  before update on public.teams
  for each row execute function private.guard_team_self_update();

-- ============================================================
-- 5. ATOMIC ADMIN SHORTLISTING & UNLOCK RPC
-- ============================================================
create or replace function public.shortlist_team_for_next_round(
  p_team_id uuid,
  p_completed_round smallint
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_admin_id uuid := (select auth.uid());
  v_team_name text;
  v_team_code text;
begin
  if not (select private.is_admin()) then
    raise exception 'Forbidden: administrator privilege required.';
  end if;
  if p_completed_round not in (1, 2, 3) then
    raise exception 'Invalid round id.';
  end if;

  select name, team_code into v_team_name, v_team_code
  from public.teams where id = p_team_id;
  if v_team_name is null then raise exception 'Team not found.'; end if;

  if p_completed_round in (1, 2) then
    -- Require submission in completed round before unlocking next round!
    if not exists (
      select 1 from public.submissions
      where team_id = p_team_id and round_id = p_completed_round
    ) then
      raise exception 'Team must submit Round % before being shortlisted for Round %.', p_completed_round, p_completed_round + 1;
    end if;

    update public.shortlists
    set status = 'shortlisted', decided_by = v_admin_id, decided_at = timezone('utc', now())
    where team_id = p_team_id and round_id = p_completed_round;

    update public.shortlists
    set status = case when status in ('locked', 'rejected') then 'eligible' else status end,
        unlock_seen = false,
        unlocked_at = timezone('utc', now()),
        decided_by = v_admin_id,
        decided_at = timezone('utc', now())
    where team_id = p_team_id and round_id = p_completed_round + 1;
  else
    update public.shortlists
    set status = 'finalist', decided_by = v_admin_id, decided_at = timezone('utc', now())
    where team_id = p_team_id and round_id = 3;
  end if;

  update public.submissions
  set status = 'shortlisted'
  where team_id = p_team_id and round_id = p_completed_round;

  insert into public.activity_logs (category, actor_name, actor_role, actor_user_id, team_id, round_id, message)
  values (
    'shortlist',
    coalesce((select display_name from public.admins where user_id = v_admin_id), 'Admin'),
    'admin',
    v_admin_id,
    p_team_id,
    case when p_completed_round < 3 then p_completed_round + 1 else 3 end,
    case
      when p_completed_round < 3 then format('Shortlisted %s (%s) and unlocked Round %s.', v_team_name, v_team_code, p_completed_round + 1)
      else format('Confirmed %s (%s) as Finalist in Round 3.', v_team_name, v_team_code)
    end
  );
end;
$$;

revoke execute on function public.shortlist_team_for_next_round(uuid, smallint) from public, anon;
grant execute on function public.shortlist_team_for_next_round(uuid, smallint) to authenticated;

-- ============================================================
-- 6. EXACT THREE STORAGE BUCKETS (team-memes, round-assets, website-assets)
-- ============================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('team-memes', 'team-memes', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('round-assets', 'round-assets', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']),
  ('website-assets', 'website-assets', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- team-memes (private): INSERT + SELECT + UPDATE required for owner upsert/replacement
drop policy if exists "team_memes_select_owner_or_admin" on storage.objects;
create policy "team_memes_select_owner_or_admin"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'team-memes'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or (select private.is_admin()))
  );

drop policy if exists "team_memes_insert_owner" on storage.objects;
create policy "team_memes_insert_owner"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'team-memes'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "team_memes_update_owner_or_admin" on storage.objects;
create policy "team_memes_update_owner_or_admin"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'team-memes'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or (select private.is_admin()))
  )
  with check (
    bucket_id = 'team-memes'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or (select private.is_admin()))
  );

drop policy if exists "team_memes_delete_admin" on storage.objects;
create policy "team_memes_delete_admin"
  on storage.objects for delete to authenticated
  using (bucket_id = 'team-memes' and (select private.is_admin()));

-- round-assets & website-assets (public read, admin write only)
drop policy if exists "public_assets_read" on storage.objects;
create policy "public_assets_read"
  on storage.objects for select to anon, authenticated
  using (bucket_id in ('round-assets', 'website-assets'));

drop policy if exists "public_assets_admin_insert" on storage.objects;
create policy "public_assets_admin_insert"
  on storage.objects for insert to authenticated
  with check (bucket_id in ('round-assets', 'website-assets') and (select private.is_admin()));

drop policy if exists "public_assets_admin_update" on storage.objects;
create policy "public_assets_admin_update"
  on storage.objects for update to authenticated
  using (bucket_id in ('round-assets', 'website-assets') and (select private.is_admin()))
  with check (bucket_id in ('round-assets', 'website-assets') and (select private.is_admin()));

drop policy if exists "public_assets_admin_delete" on storage.objects;
create policy "public_assets_admin_delete"
  on storage.objects for delete to authenticated
  using (bucket_id in ('round-assets', 'website-assets') and (select private.is_admin()));

-- ============================================================
-- 7. SELECTIVE REALTIME (Free-Plan Friendly: Low-Churn Tables)
-- ============================================================
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin alter publication supabase_realtime add table public.rounds; exception when duplicate_object then null; end;
    begin alter publication supabase_realtime add table public.timers; exception when duplicate_object then null; end;
    begin alter publication supabase_realtime add table public.shortlists; exception when duplicate_object then null; end;
    begin alter publication supabase_realtime add table public.leaderboard; exception when duplicate_object then null; end;
    begin alter publication supabase_realtime add table public.competition_settings; exception when duplicate_object then null; end;
  end if;
end $$;
