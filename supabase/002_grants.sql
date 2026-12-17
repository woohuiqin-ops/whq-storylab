-- Explicit permissions: signed-in users go through row level security; visitors who
-- are not signed in get nothing. Safe to run more than once.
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
