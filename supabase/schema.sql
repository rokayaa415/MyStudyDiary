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

-- Study Library uploads (PDFs, office documents and images).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('study-library','study-library',true,26214400,array[
'application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document',
'application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation',
'application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
'image/png','image/jpeg','image/webp','text/plain'])
on conflict (id) do update set public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "Users upload their own study files" on storage.objects;
create policy "Users upload their own study files" on storage.objects for insert to authenticated
with check (bucket_id='study-library' and (storage.foldername(name))[1]=auth.uid()::text);

drop policy if exists "Users delete their own study files" on storage.objects;
create policy "Users delete their own study files" on storage.objects for delete to authenticated
using (bucket_id='study-library' and (storage.foldername(name))[1]=auth.uid()::text);
