-- AI NOVATIVE – MEME MAKER
-- Migration 008: Fix pg_safeupdate error ("UPDATE requires a WHERE clause")
--
-- Root cause:
--   private.trg_sync_lb_published() (attached to AFTER UPDATE on public.competition_settings)
--   executed an unscoped UPDATE on public.leaderboard with no WHERE clause.
--   Because Supabase's PostgREST authenticator role preloads safeupdate, any update to
--   public.competition_settings — including public.start_round() setting active_broadcast_round —
--   aborted with "UPDATE requires a WHERE clause".
--
-- Fix (safe, additive, preserves safeupdate and all RLS/security policies):
--   1. Only sync public.leaderboard.is_published when results_published actually changes.
--   2. Include an explicit primary-key/delta WHERE clause on the UPDATE.

create or replace function private.trg_sync_lb_published()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.results_published is distinct from old.results_published then
    update public.leaderboard
    set is_published = new.results_published,
        updated_at = timezone('utc', now())
    where team_id is not null
      and is_published is distinct from new.results_published;
  end if;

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
