-- AI NOVATIVE – MEME MAKER
-- Migration 006: Per-Question Individual Meme Submissions
-- Safe, additive migration: extends public.submissions with question_id & question_slot,
-- replaces unique(team_id, round_id) with unique(team_id, question_id) + legacy null-question unique index,
-- and enforces question publication & round matching via trigger.
-- Does NOT delete any existing records or modify rounds/timers/scoring/shortlisting/leaderboard.

alter table public.submissions
  add column if not exists question_id uuid references public.round_questions (id) on delete restrict,
  add column if not exists question_slot smallint check (question_slot is null or question_slot between 1 and 5);

alter table public.submissions
  drop constraint if exists submissions_team_id_round_id_key;

alter table public.submissions
  add constraint submissions_team_id_question_id_key unique (team_id, question_id);

create unique index if not exists idx_submissions_team_round_legacy_unique
  on public.submissions (team_id, round_id)
  where question_id is null;

create index if not exists idx_submissions_question_id
  on public.submissions (question_id);

create index if not exists idx_submissions_round_slot_time
  on public.submissions (round_id, question_slot, submitted_at desc);

-- Enforce that question-linked submissions point strictly to a PUBLISHED question
-- belonging to the same round, and lock question_slot to the canonical slot_number.
create or replace function private.validate_submission_question()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_round_id smallint;
  v_slot smallint;
  v_status text;
begin
  if tg_op = 'UPDATE' and not (select private.is_admin()) then
    if new.question_id is distinct from old.question_id then
      raise exception 'Submission question linkage cannot be changed.';
    end if;
  end if;

  if new.question_id is not null then
    select q.round_id, q.slot_number, q.status
      into v_round_id, v_slot, v_status
    from public.round_questions q
    where q.id = new.question_id;

    if v_round_id is null then
      raise exception 'Referenced question does not exist.';
    end if;
    if v_status <> 'published' then
      raise exception 'Submissions are allowed only for published questions.';
    end if;
    if v_round_id <> new.round_id then
      raise exception 'Question does not belong to Round %.', new.round_id;
    end if;
    new.question_slot := v_slot;
  else
    new.question_slot := null;
  end if;

  return new;
end;
$$;

revoke execute on function private.validate_submission_question() from public, anon, authenticated;

drop trigger if exists trg_validate_submission_question on public.submissions;
create trigger trg_validate_submission_question
  before insert or update on public.submissions
  for each row execute function private.validate_submission_question();
