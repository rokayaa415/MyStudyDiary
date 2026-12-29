-- My Study Diary: cloud sync table and row-level security
-- Run this whole file in Supabase SQL Editor for project oroseodewqpdrqmejcxz.

create table if not exists public.study_diaries (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.study_diaries enable row level security;

drop policy if exists "Users can read their own diary" on public.study_diaries;
create policy "Users can read their own diary"
  on public.study_diaries for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own diary" on public.study_diaries;
create policy "Users can insert their own diary"
  on public.study_diaries for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own diary" on public.study_diaries;
create policy "Users can update their own diary"
  on public.study_diaries for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update on public.study_diaries to authenticated;
