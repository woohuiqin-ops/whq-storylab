-- 1) Let the app's server (service key) write profiles and AI usage records.
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- 2) Turn an account that was wrongly created as a student into a teacher.
--    Replace the email below with the teacher's email, then run.
update public.profiles set role = 'teacher'
where id = (select id from auth.users where email = lower('teacher@example.com'));
