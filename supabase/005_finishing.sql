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
