-- AI NOVATIVE – MEME MAKER
-- Seed file: EXACTLY 3 competition rounds, 3 timers, and singleton settings.
-- Admin auth accounts (saran, anusha, varshika) are provisioned securely via scripts/seed-admins.mjs.

insert into public.rounds (
  id, code, title, subtitle, theme_description, artwork_path, artwork_caption,
  status, enabled, instructions, deadline_at, max_file_size_mb, accepted_formats
)
values
  (
    1,
    'ROUND 01',
    'ROUND 1 – MEME CHALLENGE',
    'The Spark of Satire',
    'Transform everyday collegiate life into sharp, unmistakable visual humour. Original framing, crisp typography, and cultural timing define Round 1.',
    '/images/rounds/round-1.svg',
    'Faceted prism refracting golden sparks of imagination',
    'open',
    true,
    'Submit one original single-frame meme depicting campus life, creative deadlines, or digital culture. Accepted formats: JPG, JPEG, PNG, or WEBP (max 5 MB; auto-compressed before upload). Watermarks, recycled viral edits, and offensive content are disqualified.',
    timezone('utc', now()) + interval '2 hours',
    5,
    array['image/jpeg', 'image/png', 'image/webp']
  ),
  (
    2,
    'ROUND 02',
    'ROUND 2 – MEME CHALLENGE',
    'Refined Wit & Craft',
    'Only shortlisted trios advance here. Elevate visual storytelling with layered irony, unexpected analogies, and bespoke composition worthy of a gallery.',
    '/images/rounds/round-2.svg',
    'Interlocking glass masks suspended in gilded orbital rings',
    'open',
    true,
    'Unlocked exclusively for teams shortlisted after Round 1. Craft a high-concept meme exploring teamwork, ambition, or modern technology paradoxes. Strong visual hierarchy and original captions score highest across Humour and Originality.',
    timezone('utc', now()) + interval '5 hours',
    5,
    array['image/jpeg', 'image/png', 'image/webp']
  ),
  (
    3,
    'ROUND 03',
    'ROUND 3 – FINAL MEME CHALLENGE',
    'The Sovereign Finale',
    'The pinnacle championship round. Deliver a museum-grade finale piece combining cultural resonance, fearless wit, and iconic visual execution.',
    '/images/rounds/round-3.svg',
    'Crystalline championship chalice glowing with liquid gold',
    'open',
    true,
    'Reserved exclusively for Finalists shortlisted from Round 2. Present your magnum opus meme—the single piece that defines your team''s comedic signature. All four judging criteria carry equal weight out of 100 points.',
    timezone('utc', now()) + interval '8 hours',
    5,
    array['image/jpeg', 'image/png', 'image/webp']
  )
on conflict (id) do update set
  title = excluded.title,
  subtitle = excluded.subtitle,
  artwork_path = excluded.artwork_path;

insert into public.timers (round_id, duration_seconds, remaining_seconds, status, last_started_at)
values
  (1, 2700, 2700, 'waiting', null),
  (2, 3600, 3600, 'waiting', null),
  (3, 5400, 5400, 'waiting', null)
on conflict (round_id) do nothing;

insert into public.competition_settings (
  id, results_published, winner_team_id, active_broadcast_round,
  announcement_banner, platform_tagline, reduced_motion_default, particles_default
)
values (
  1,
  false,
  null,
  1,
  'Round 1 is live. Submit your original meme before the crystal timer expires to qualify for Round 2 shortlisting.',
  'AI NOVATIVE – MEME MAKER',
  false,
  true
)
on conflict (id) do update set
  platform_tagline = excluded.platform_tagline;
