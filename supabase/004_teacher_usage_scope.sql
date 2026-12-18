-- Teachers only see AI usage of students enrolled in their own classes.
drop policy if exists "teachers read usage" on public.ai_usage;
drop policy if exists "teachers read own students usage" on public.ai_usage;
create policy "teachers read own students usage" on public.ai_usage for select using (
  exists (select 1 from public.group_members m join public.groups g on g.id = m.group_id
          where m.student_id = ai_usage.user_id and g.teacher_id = auth.uid()));
