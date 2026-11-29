-- Blackout: The Night Shift (VoiceSkill) Supabase Schema + RLS

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  language text not null default 'en' check (language in ('en', 'hi')),
  role text not null default 'learner' check (role in ('learner', 'trainer')),
  created_at timestamptz not null default now()
);

create table if not exists public.scenarios (
  id text primary key,
  trade text not null,
  version int not null default 1,
  definition jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists public.attempts (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid references public.profiles(id) on delete set null,
  learner_name text,
  scenario_id text not null default 'blackout-night-shift',
  started_at timestamptz not null default now(),
  ended_at timestamptz not null default now(),
  scores jsonb not null,
  weighted_score int not null,
  badge text not null,
  mistakes jsonb not null default '[]'::jsonb
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.attempts(id) on delete cascade,
  ts timestamptz not null default now(),
  transcript text,
  intent text not null,
  stage text not null,
  outcome text not null check (outcome in ('correct', 'mistake', 'hint'))
);

create table if not exists public.badges (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references public.profiles(id) on delete cascade,
  level text not null check (level in ('Safety Aware', 'Competent', 'Job Ready')),
  awarded_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.attempts enable row level security;
alter table public.events enable row level security;
alter table public.badges enable row level security;

-- Learners see only their own rows; trainers see all class rows.
create policy "profiles_select" on public.profiles
  for select using (
    auth.uid() = id
    or exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'trainer'
    )
  );

create policy "attempts_select" on public.attempts
  for select using (
    auth.uid() = learner_id
    or exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'trainer'
    )
  );

create policy "attempts_insert" on public.attempts
  for insert with check (auth.uid() = learner_id or learner_id is null);

create policy "events_select" on public.events
  for select using (
    exists (
      select 1 from public.attempts a
      where a.id = attempt_id
        and (
          a.learner_id = auth.uid()
          or exists (
            select 1 from public.profiles p
            where p.id = auth.uid() and p.role = 'trainer'
          )
        )
    )
  );

create policy "badges_select" on public.badges
  for select using (
    auth.uid() = learner_id
    or exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'trainer'
    )
  );
