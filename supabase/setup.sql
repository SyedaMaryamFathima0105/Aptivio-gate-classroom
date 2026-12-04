-- Aptivio shared classroom schema
-- Run once in Supabase Dashboard > SQL Editor using the project owner account.
-- This script creates one classroom membership per account. Admins can only
-- manage their own classroom; students can read lessons in that classroom.

create extension if not exists pgcrypto;

create table if not exists public.aptivio_classrooms (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  join_code text not null unique check (join_code ~ '^[A-Z0-9-]{12,24}$'),
  owner_id uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);

create table if not exists public.aptivio_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  role text not null default 'unassigned' check (role in ('unassigned','admin','student')),
  classroom_id uuid references public.aptivio_classrooms(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.aptivio_lessons (
  id uuid primary key default gen_random_uuid(),
  classroom_id uuid not null references public.aptivio_classrooms(id) on delete cascade,
  title text not null check (char_length(title) between 2 and 180),
  topic text not null check (char_length(topic) between 2 and 100),
  subtopic text not null check (char_length(subtopic) between 1 and 120),
  challenge_day smallint check (challenge_day between 1 and 60),
  note text not null default '' check (char_length(note) <= 2000),
  video_path text not null,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint lessons_video_path_matches_class check (split_part(video_path, '/', 1) = classroom_id::text)
);

create index if not exists lessons_classroom_topic_created_idx
  on public.aptivio_lessons (classroom_id, topic, created_at desc);
create index if not exists lessons_classroom_day_idx
  on public.aptivio_lessons (classroom_id, challenge_day) where challenge_day is not null;
create index if not exists profiles_classroom_idx on public.aptivio_profiles(classroom_id);

create or replace function public.aptivio_handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.aptivio_profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists aptivio_on_auth_user_created on auth.users;
create trigger aptivio_on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.aptivio_handle_new_user();
revoke all on function public.aptivio_handle_new_user() from public, anon, authenticated;

create or replace function public.aptivio_is_class_member(target_class uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.aptivio_profiles p
    where p.id = (select auth.uid()) and p.classroom_id = target_class
      and p.role in ('admin', 'student')
  );
$$;

create or replace function public.aptivio_is_class_admin(target_class uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.aptivio_profiles p
    where p.id = (select auth.uid()) and p.classroom_id = target_class and p.role = 'admin'
  );
$$;

revoke all on function public.aptivio_is_class_member(uuid) from public, anon;
revoke all on function public.aptivio_is_class_admin(uuid) from public, anon;
grant execute on function public.aptivio_is_class_member(uuid) to authenticated;
grant execute on function public.aptivio_is_class_admin(uuid) to authenticated;

create or replace function public.aptivio_create_classroom(p_name text, p_join_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_class uuid;
  v_code text := upper(trim(p_join_code));
  v_updated integer;
begin
  if v_user is null then raise exception 'Sign in before creating a classroom.'; end if;
  if char_length(trim(p_name)) not between 2 and 120 then raise exception 'Enter a classroom name (2–120 characters).'; end if;
  if v_code !~ '^[A-Z0-9-]{12,24}$' then raise exception 'Use a classroom code with 12–24 letters, numbers, or hyphens.'; end if;
  if exists (select 1 from public.aptivio_profiles where id = v_user and classroom_id is not null) then
    raise exception 'This account already belongs to a classroom.';
  end if;

  insert into public.aptivio_classrooms (name, join_code, owner_id)
  values (trim(p_name), v_code, v_user)
  returning id into v_class;

  update public.aptivio_profiles set role = 'admin', classroom_id = v_class
    where id = v_user and classroom_id is null;
  get diagnostics v_updated = row_count;
  if v_updated = 0 then raise exception 'This account already belongs to a classroom.'; end if;
  return v_class;
end;
$$;

create or replace function public.aptivio_join_classroom(p_join_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_class uuid;
  v_updated integer;
begin
  if v_user is null then raise exception 'Sign in before joining a classroom.'; end if;
  if exists (select 1 from public.aptivio_profiles where id = v_user and classroom_id is not null) then
    raise exception 'This account already belongs to a classroom.';
  end if;

  select id into v_class from public.aptivio_classrooms where join_code = upper(trim(p_join_code));
  if v_class is null then raise exception 'That classroom code was not found.'; end if;

  update public.aptivio_profiles set role = 'student', classroom_id = v_class
    where id = v_user and classroom_id is null;
  get diagnostics v_updated = row_count;
  if v_updated = 0 then raise exception 'This account already belongs to a classroom.'; end if;
  return v_class;
end;
$$;

create or replace function public.aptivio_get_my_class_join_code()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text;
begin
  select c.join_code into v_code
  from public.aptivio_classrooms c
  join public.aptivio_profiles p on p.classroom_id = c.id
  where p.id = auth.uid() and p.role = 'admin';
  if v_code is null then raise exception 'Only classroom administrators can view the join code.'; end if;
  return v_code;
end;
$$;

revoke all on function public.aptivio_create_classroom(text, text) from public, anon;
revoke all on function public.aptivio_join_classroom(text) from public, anon;
grant execute on function public.aptivio_create_classroom(text, text) to authenticated;
grant execute on function public.aptivio_join_classroom(text) to authenticated;
revoke all on function public.aptivio_get_my_class_join_code() from public, anon;
grant execute on function public.aptivio_get_my_class_join_code() to authenticated;

alter table public.aptivio_classrooms enable row level security;
alter table public.aptivio_profiles enable row level security;
alter table public.aptivio_lessons enable row level security;

drop policy if exists "members read their classroom" on public.aptivio_classrooms;
create policy "members read their classroom" on public.aptivio_classrooms
  for select to authenticated using (public.aptivio_is_class_member(id));

drop policy if exists "members read classroom profiles" on public.aptivio_profiles;
create policy "members read classroom profiles" on public.aptivio_profiles
  for select to authenticated using (
    id = (select auth.uid()) or public.aptivio_is_class_member(classroom_id)
  );

drop policy if exists "users edit own profile name" on public.aptivio_profiles;
create policy "users edit own profile name" on public.aptivio_profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

drop policy if exists "class members read lessons" on public.aptivio_lessons;
create policy "class members read lessons" on public.aptivio_lessons
  for select to authenticated using (public.aptivio_is_class_member(classroom_id));

drop policy if exists "class admins create lessons" on public.aptivio_lessons;
create policy "class admins create lessons" on public.aptivio_lessons
  for insert to authenticated with check (
    public.aptivio_is_class_admin(classroom_id) and created_by = (select auth.uid())
  );

drop policy if exists "class admins update lessons" on public.aptivio_lessons;
create policy "class admins update lessons" on public.aptivio_lessons
  for update to authenticated using (public.aptivio_is_class_admin(classroom_id))
  with check (public.aptivio_is_class_admin(classroom_id));

drop policy if exists "class admins delete lessons" on public.aptivio_lessons;
create policy "class admins delete lessons" on public.aptivio_lessons
  for delete to authenticated using (public.aptivio_is_class_admin(classroom_id));

-- Authenticated users may read profile and lesson rows through the API; RLS
-- policies above decide which classroom records each account can actually see.
revoke all on public.aptivio_classrooms, public.aptivio_profiles, public.aptivio_lessons from anon, authenticated;
grant select (id, name) on public.aptivio_classrooms to authenticated;
grant select on public.aptivio_profiles, public.aptivio_lessons to authenticated;
grant update (full_name) on public.aptivio_profiles to authenticated;
grant insert, update, delete on public.aptivio_lessons to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'aptivio-videos', 'aptivio-videos', false, 52428800,
  array['video/mp4','video/webm','video/quicktime','video/x-m4v']
)
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "class members read lesson videos" on storage.objects;
create policy "class members read lesson videos" on storage.objects
  for select to authenticated using (
    bucket_id = 'aptivio-videos'
    and public.aptivio_is_class_member(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "class admins upload lesson videos" on storage.objects;
create policy "class admins upload lesson videos" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'aptivio-videos'
    and public.aptivio_is_class_admin(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "class admins delete lesson videos" on storage.objects;
create policy "class admins delete lesson videos" on storage.objects
  for delete to authenticated using (
    bucket_id = 'aptivio-videos'
    and public.aptivio_is_class_admin(((storage.foldername(name))[1])::uuid)
  );
