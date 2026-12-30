-- AI NOVATIVE – MEME MAKER
-- Migration 005: Round-Wise Question Management (5 R1 themes, 3 R2 questions, 2 R3 questions)
-- Safe, additive only: creates public.round_questions, strict RLS, atomic RPCs, and Realtime entry.
-- Does NOT modify or delete any existing tables or records.

create table if not exists public.round_questions (
  id uuid primary key default gen_random_uuid(),
  round_id smallint not null references public.rounds (id) on delete cascade check (round_id in (1, 2, 3)),
  slot_number smallint not null,
  prompt_text text not null check (char_length(trim(prompt_text)) between 1 and 600),
  status text not null default 'draft' check (status in ('draft', 'published')),
  created_by uuid references auth.users (id) on delete set null,
  created_by_username text not null default '',
  updated_by uuid references auth.users (id) on delete set null,
  updated_by_username text not null default '',
  published_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (round_id, slot_number, status),
  constraint chk_round_question_slot_limit check (
    (round_id = 1 and slot_number between 1 and 5)
    or (round_id = 2 and slot_number between 1 and 3)
    or (round_id = 3 and slot_number between 1 and 2)
  )
);

create index if not exists idx_round_questions_round_status_slot
  on public.round_questions (round_id, status, slot_number asc);
create index if not exists idx_round_questions_created_by
  on public.round_questions (created_by);
create index if not exists idx_round_questions_updated_by
  on public.round_questions (updated_by);

drop trigger if exists trg_round_questions_updated_at on public.round_questions;
create trigger trg_round_questions_updated_at
  before update on public.round_questions
  for each row execute function private.touch_updated_at();

-- ============================================================
-- ROW LEVEL SECURITY & LEAST PRIVILEGE
-- ============================================================
alter table public.round_questions enable row level security;

revoke all on table public.round_questions from public, anon, authenticated;
grant select, insert, update, delete on table public.round_questions to authenticated;

drop policy if exists round_questions_select_admin_or_published on public.round_questions;
create policy round_questions_select_admin_or_published
  on public.round_questions for select to authenticated
  using (
    (select private.is_admin())
    or (
      status = 'published'
      and exists (
        select 1 from public.shortlists sl
        where sl.team_id = (select private.current_team_id())
          and sl.round_id = round_questions.round_id
          and sl.status <> 'locked'
      )
    )
  );

drop policy if exists round_questions_insert_admin_only on public.round_questions;
create policy round_questions_insert_admin_only
  on public.round_questions for insert to authenticated
  with check ((select private.is_admin()));

drop policy if exists round_questions_update_admin_only on public.round_questions;
create policy round_questions_update_admin_only
  on public.round_questions for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists round_questions_delete_admin_only on public.round_questions;
create policy round_questions_delete_admin_only
  on public.round_questions for delete to authenticated
  using ((select private.is_admin()));

-- ============================================================
-- ATOMIC ADMIN RPCS (SECURITY INVOKER — preserves full RLS)
-- ============================================================
create or replace function public.save_round_question_drafts(
  p_round_id smallint,
  p_prompts text[]
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_admin_id uuid := (select auth.uid());
  v_admin_username text;
  v_admin_display text;
  v_expected smallint;
  v_idx integer;
  v_trimmed text;
  v_saved_count integer := 0;
begin
  if not (select private.is_admin()) then
    raise exception 'Forbidden: administrator privilege required.';
  end if;

  v_expected := case p_round_id
    when 1 then 5
    when 2 then 3
    when 3 then 2
    else null
  end;
  if v_expected is null then
    raise exception 'Invalid round id.';
  end if;

  if p_prompts is null or coalesce(array_length(p_prompts, 1), 0) > v_expected then
    raise exception 'Round % supports at most % items.', p_round_id, v_expected;
  end if;

  select username, display_name into v_admin_username, v_admin_display
  from public.admins
  where user_id = v_admin_id and is_active = true;

  for v_idx in 1..v_expected loop
    v_trimmed := trim(coalesce(p_prompts[v_idx], ''));
    if v_trimmed = '' then
      delete from public.round_questions
      where round_id = p_round_id and slot_number = v_idx and status = 'draft';
    else
      if char_length(v_trimmed) > 600 then
        raise exception 'Item % exceeds maximum length of 600 characters.', v_idx;
      end if;
      v_saved_count := v_saved_count + 1;
      insert into public.round_questions (
        round_id, slot_number, prompt_text, status,
        created_by, created_by_username, updated_by, updated_by_username, published_at
      )
      values (
        p_round_id, v_idx, v_trimmed, 'draft',
        v_admin_id, v_admin_username, v_admin_id, v_admin_username, null
      )
      on conflict (round_id, slot_number, status) do update set
        prompt_text = excluded.prompt_text,
        updated_by = v_admin_id,
        updated_by_username = v_admin_username,
        updated_at = timezone('utc', now());
    end if;
  end loop;

  insert into public.activity_logs (category, actor_name, actor_role, actor_user_id, round_id, message)
  values (
    'round',
    coalesce(v_admin_display, 'Admin'),
    'admin',
    v_admin_id,
    p_round_id,
    format('Saved draft for Round %s questions (%s/%s filled).', p_round_id, v_saved_count, v_expected)
  );
end;
$$;

revoke execute on function public.save_round_question_drafts(smallint, text[]) from public, anon;
grant execute on function public.save_round_question_drafts(smallint, text[]) to authenticated;

create or replace function public.publish_round_questions(
  p_round_id smallint,
  p_prompts text[]
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_admin_id uuid := (select auth.uid());
  v_admin_username text;
  v_admin_display text;
  v_expected smallint;
  v_idx integer;
  v_trimmed text;
  v_now timestamptz := timezone('utc', now());
  v_had_published boolean;
begin
  if not (select private.is_admin()) then
    raise exception 'Forbidden: administrator privilege required.';
  end if;

  v_expected := case p_round_id
    when 1 then 5
    when 2 then 3
    when 3 then 2
    else null
  end;
  if v_expected is null then
    raise exception 'Invalid round id.';
  end if;

  if p_prompts is null or coalesce(array_length(p_prompts, 1), 0) <> v_expected then
    raise exception 'Round % requires exactly % items before publishing.', p_round_id, v_expected;
  end if;

  select username, display_name into v_admin_username, v_admin_display
  from public.admins
  where user_id = v_admin_id and is_active = true;

  select exists (
    select 1 from public.round_questions
    where round_id = p_round_id and status = 'published'
  ) into v_had_published;

  for v_idx in 1..v_expected loop
    v_trimmed := trim(coalesce(p_prompts[v_idx], ''));
    if v_trimmed = '' then
      raise exception 'Item % cannot be empty before publishing Round %.', v_idx, p_round_id;
    end if;
    if char_length(v_trimmed) > 600 then
      raise exception 'Item % exceeds maximum length of 600 characters.', v_idx;
    end if;

    insert into public.round_questions (
      round_id, slot_number, prompt_text, status,
      created_by, created_by_username, updated_by, updated_by_username, published_at
    )
    values (
      p_round_id, v_idx, v_trimmed, 'published',
      v_admin_id, v_admin_username, v_admin_id, v_admin_username, v_now
    )
    on conflict (round_id, slot_number, status) do update set
      prompt_text = excluded.prompt_text,
      updated_by = v_admin_id,
      updated_by_username = v_admin_username,
      published_at = v_now,
      updated_at = v_now;
  end loop;

  -- Clear draft staging rows for this round once published cleanly
  delete from public.round_questions
  where round_id = p_round_id and status = 'draft';

  insert into public.activity_logs (category, actor_name, actor_role, actor_user_id, round_id, message)
  values (
    'round',
    coalesce(v_admin_display, 'Admin'),
    'admin',
    v_admin_id,
    p_round_id,
    case
      when v_had_published then format('Updated and republished Round %s (%s items).', p_round_id, v_expected)
      else format('Published Round %s questions (%s items).', p_round_id, v_expected)
    end
  );
end;
$$;

revoke execute on function public.publish_round_questions(smallint, text[]) from public, anon;
grant execute on function public.publish_round_questions(smallint, text[]) to authenticated;

-- ============================================================
-- REALTIME (RLS guarantees participants receive ONLY published rows for unlocked rounds)
-- ============================================================
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin alter publication supabase_realtime add table public.round_questions; exception when duplicate_object then null; end;
  end if;
end $$;
