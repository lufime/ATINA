-- Restrict the public site notice policy to read-only access.
-- The previous policy omitted "FOR SELECT", so PostgreSQL treated it as
-- FOR ALL. With a USING (true) expression and write grants to anon, this
-- could allow anonymous users to change the public notice row.

drop policy if exists atina_notice_read_all on public.atina_site_notice;
create policy atina_notice_read_all
  on public.atina_site_notice
  for select
  to anon, authenticated
  using (true);

drop policy if exists atina_notice_admin_insert on public.atina_site_notice;
create policy atina_notice_admin_insert
  on public.atina_site_notice
  for insert
  to authenticated
  with check ((auth.jwt() ->> 'email') = 'lufime@gmail.com');

drop policy if exists atina_notice_admin_update on public.atina_site_notice;
create policy atina_notice_admin_update
  on public.atina_site_notice
  for update
  to authenticated
  using ((auth.jwt() ->> 'email') = 'lufime@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'lufime@gmail.com');

revoke all privileges on table public.atina_site_notice from public, anon, authenticated;
grant select on table public.atina_site_notice to anon;
grant select, insert, update on table public.atina_site_notice to authenticated;
grant all privileges on table public.atina_site_notice to service_role;
