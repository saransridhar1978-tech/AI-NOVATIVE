-- AI NOVATIVE – MEME MAKER
-- Migration 004: Fix nested trigger guard blocking participant submissions + tighten rls_auto_enable()
-- SAFE, NON-DESTRUCTIVE (creates/replaces 2 internal trigger functions and revokes public execute on Supabase helper).
-- NOTE: Prepared locally only. Apply ONLY after explicit user authorization on production AI-NOVATIVE.

-- 1. Allow internal private.sync_submission_shortlist() trigger to mark current round 'submitted'
--    while continuing to BLOCK direct participant updates to public.shortlists.
create or replace function private.guard_shortlists_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if current_setting('ainovative.internal_sync', true) = 'on' then
    return new;
  end if;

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

create or replace function private.sync_submission_shortlist()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform set_config('ainovative.internal_sync', 'on', true);
  update public.shortlists
  set status = case when status in ('shortlisted', 'finalist', 'winner') then status else 'submitted' end,
      updated_at = timezone('utc', now())
  where team_id = new.team_id and round_id = new.round_id;
  perform set_config('ainovative.internal_sync', 'off', true);
  return new;
end;
$$;

revoke execute on function private.sync_submission_shortlist() from public, anon, authenticated;

-- 2. Remediate the 2 Supabase db advisors warnings on public.rls_auto_enable()
do $$
begin
  if exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'rls_auto_enable'
  ) then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;
