-- StoryLab by WHQ: database schema for Supabase (Postgres).
-- Run this once in the Supabase SQL editor of a new project.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  role text not null check (role in ('student', 'teacher')),
  created_at timestamptz not null default now()
);

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  teacher_id uuid not null references public.profiles (id) on delete cascade,
  join_code text not null unique,
  deadline_weekday int not null default 5 check (deadline_weekday between 0 and 6), -- 0 = Sunday
  created_at timestamptz not null default now()
);

create table public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, student_id)
);

create table public.books (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete cascade,
  group_id uuid references public.groups (id) on delete set null,
  format text not null default 'novel' check (format in ('novel', 'comic')),
  title text not null default '',
  genre text not null default '',
  plot text not null default '',
  characters text not null default '',
  settings text not null default '',
  chapter_count int not null default 8 check (chapter_count between 1 and 60),
  target_length int not null default 1500,
  start_date date,
  status text not null default 'planning'
    check (status in ('planning', 'plan_submitted', 'writing', 'finishing', 'complete')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.chapters (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books (id) on delete cascade,
  number int not null,
  summary text not null default '',
  content text not null default '',
  status text not null default 'not_started'
    check (status in ('not_started', 'drafting', 'submitted', 'reviewed', 'final')),
  due_date date,
  submitted_at timestamptz,
  ai_review text,
  ai_reviewed_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (book_id, number)
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books (id) on delete cascade,
  chapter_id uuid references public.chapters (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

create table public.ai_usage (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles (id) on delete set null,
  kind text not null,
  model text not null,
  input_tokens int not null default 0,
  output_tokens int not null default 0,
  created_at timestamptz not null default now()
);

-- Helper functions (security definer so RLS policies can call them without recursion)
create or replace function public.is_teacher() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'teacher');
$$;

create or replace function public.teaches_book(b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from books bk join groups g on g.id = bk.group_id
    where bk.id = b and g.teacher_id = auth.uid()
  );
$$;

create or replace function public.owns_book(b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from books where id = b and student_id = auth.uid());
$$;

create or replace function public.in_group(g uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from group_members where group_id = g and student_id = auth.uid());
$$;

create or replace function public.teaches_group(g uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from groups where id = g and teacher_id = auth.uid());
$$;

-- Row level security
alter table public.profiles enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.books enable row level security;
alter table public.chapters enable row level security;
alter table public.comments enable row level security;
alter table public.ai_usage enable row level security;

-- profiles: you see yourself; teachers see students in their groups; students see their teacher
create policy "own profile" on public.profiles for select using (id = auth.uid());
create policy "teacher sees group students" on public.profiles for select using (
  exists (select 1 from group_members m join groups g on g.id = m.group_id
          where m.student_id = profiles.id and g.teacher_id = auth.uid()));
create policy "student sees teacher" on public.profiles for select using (
  exists (select 1 from group_members m join groups g on g.id = m.group_id
          where g.teacher_id = profiles.id and m.student_id = auth.uid()));
create policy "update own profile" on public.profiles for update using (id = auth.uid())
  with check (id = auth.uid() and role = (select role from profiles where id = auth.uid()));

-- groups
create policy "teacher manages own groups" on public.groups for all
  using (teacher_id = auth.uid()) with check (teacher_id = auth.uid() and public.is_teacher());
create policy "student sees joined groups" on public.groups for select using (public.in_group(id));

-- group_members (joining happens through the join_group function below)
create policy "student sees own membership" on public.group_members for select using (student_id = auth.uid());
create policy "teacher sees group members" on public.group_members for select using (public.teaches_group(group_id));
create policy "teacher removes members" on public.group_members for delete using (public.teaches_group(group_id));

-- books
create policy "student manages own books" on public.books for all
  using (student_id = auth.uid()) with check (student_id = auth.uid());
create policy "teacher reads group books" on public.books for select using (public.teaches_book(id));
create policy "teacher updates group books" on public.books for update using (public.teaches_book(id));

-- chapters
create policy "student manages own chapters" on public.chapters for all
  using (public.owns_book(book_id)) with check (public.owns_book(book_id));
create policy "teacher reads group chapters" on public.chapters for select using (public.teaches_book(book_id));

-- comments
create policy "read comments on visible books" on public.comments for select
  using (public.owns_book(book_id) or public.teaches_book(book_id));
create policy "write comments on visible books" on public.comments for insert
  with check (author_id = auth.uid() and (public.owns_book(book_id) or public.teaches_book(book_id)));

-- ai_usage: written by the server with the service key; teachers can read totals
create policy "teachers read own students usage" on public.ai_usage for select using (
  exists (select 1 from public.group_members m join public.groups g on g.id = m.group_id
          where m.student_id = ai_usage.user_id and g.teacher_id = auth.uid()));

-- Create a profile automatically at sign-up from the metadata the app sends.
-- Teacher accounts need the teacher code, checked in the app before sign-up.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name, role)
  values (new.id,
          coalesce(new.raw_user_meta_data ->> 'full_name', ''),
          case when new.raw_app_meta_data ->> 'role' = 'teacher' then 'teacher' else 'student' end);
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Students join a group with the teacher's join code.
create or replace function public.join_group(code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare gid uuid;
begin
  select id into gid from groups where join_code = upper(trim(code));
  if gid is null then raise exception 'No class found for that code'; end if;
  insert into group_members (group_id, student_id) values (gid, auth.uid())
    on conflict do nothing;
  update books set group_id = gid where student_id = auth.uid() and group_id is null;
  return gid;
end;
$$;

-- Sets weekly due dates when a teacher approves a plan: chapter n is due start + 7n days.
create or replace function public.set_due_dates(b uuid, start_on date) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.teaches_book(b) then raise exception 'Not your student'; end if;
  update chapters set due_date = start_on + (number * 7) where book_id = b;
end;
$$;

-- Only the teacher can approve a plan (move a book from plan_submitted to writing).
create or replace function public.guard_book_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status in ('writing', 'finishing', 'complete') and old.status in ('planning', 'plan_submitted')
     and auth.uid() is not null and not public.teaches_book(new.id) then
    raise exception 'Only the teacher can approve a plan';
  end if;
  return new;
end;
$$;

create trigger books_status_guard before update of status on public.books
  for each row execute function public.guard_book_status();

-- Permissions (also in 002_grants.sql for projects set up before it existed)
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

revoke all on all tables in schema public from anon;
revoke execute on all functions in schema public from anon, public;
grant execute on function public.join_group(text) to authenticated;
grant execute on function public.set_due_dates(uuid, date) to authenticated;
grant execute on function public.is_teacher() to authenticated;
grant execute on function public.teaches_book(uuid) to authenticated;
grant execute on function public.owns_book(uuid) to authenticated;
grant execute on function public.in_group(uuid) to authenticated;
grant execute on function public.teaches_group(uuid) to authenticated;

grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
-- Finishing stage: book details, cover style and the teacher's final approval.
alter table public.books
  add column if not exists author_name text not null default '',
  add column if not exists dedication text not null default '',
  add column if not exists about_author text not null default '',
  add column if not exists blurb text not null default '',
  add column if not exists cover_style text not null default 'classic',
  add column if not exists approved_at timestamptz;

alter table public.books drop constraint if exists books_status_check;
alter table public.books add constraint books_status_check
  check (status in ('planning', 'plan_submitted', 'writing', 'finishing', 'book_submitted', 'complete'));

-- Only the teacher can approve a plan or approve the finished book.
create or replace function public.guard_book_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.teaches_book(new.id) then
    if new.status in ('writing', 'finishing', 'book_submitted', 'complete')
       and old.status in ('planning', 'plan_submitted') then
      raise exception 'Only the teacher can approve a plan';
    end if;
    if new.status = 'complete' and old.status <> 'complete' then
      raise exception 'Only the teacher can approve the finished book';
    end if;
  end if;
  return new;
end;
$$;

-- Student uploads: their own cover picture, and pictures for each chapter (comic pages or illustrations).
alter table public.books add column if not exists cover_image text;
alter table public.chapters add column if not exists illustrations text[] not null default '{}';
-- An earlier draft of this file had one picture per chapter; carry any over.
do $$ begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'chapters' and column_name = 'illustration') then
    execute 'update public.chapters set illustrations = array[illustration] where illustration is not null and illustrations = ''{}''';
    alter table public.chapters drop column illustration;
  end if;
end $$;

-- Private bucket. Files live at <book id>/<file name>.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('book-images', 'book-images', false, 3145728, array['image/png', 'image/jpeg'])
on conflict (id) do update
  set public = false, file_size_limit = 3145728, allowed_mime_types = array['image/png', 'image/jpeg'];

create or replace function public.image_book(path text) returns uuid
language sql immutable as $$
  select case when split_part(path, '/', 1) ~ '^[0-9a-f-]{36}$' then split_part(path, '/', 1)::uuid end;
$$;
grant execute on function public.image_book(text) to authenticated;

drop policy if exists "book images: owner or teacher reads" on storage.objects;
create policy "book images: owner or teacher reads" on storage.objects for select to authenticated
  using (bucket_id = 'book-images'
         and (public.owns_book(public.image_book(name)) or public.teaches_book(public.image_book(name))));

drop policy if exists "book images: owner adds" on storage.objects;
create policy "book images: owner adds" on storage.objects for insert to authenticated
  with check (bucket_id = 'book-images' and public.owns_book(public.image_book(name)));

drop policy if exists "book images: owner changes" on storage.objects;
create policy "book images: owner changes" on storage.objects for update to authenticated
  using (bucket_id = 'book-images' and public.owns_book(public.image_book(name)));

drop policy if exists "book images: owner removes" on storage.objects;
create policy "book images: owner removes" on storage.objects for delete to authenticated
  using (bucket_id = 'book-images' and public.owns_book(public.image_book(name)));
