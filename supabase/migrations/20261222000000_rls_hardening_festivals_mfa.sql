-- RLS hardening for festivals (#187): mirror can_edit_event so only the
-- creator of an unverified festival or a moderator can update/delete it,
-- and writes require MFA (aal2) when enrolled.

alter table public.festivals
  add column if not exists created_by uuid references auth.users(id) on delete set null default auth.uid(),
  add column if not exists is_verified boolean not null default false;

create or replace function public.can_edit_festival(target_festival_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.mfa_satisfied()
    and (
      public.is_moderator()
      or exists (
        select 1 from public.festivals f
        where f.id = target_festival_id
          and f.created_by = (select auth.uid())
          and coalesce(f.is_verified, false) = false
      )
    )
$$;

revoke execute on function public.can_edit_festival(uuid) from public;
grant execute on function public.can_edit_festival(uuid) to authenticated, service_role;

drop policy if exists "festivals_update_restrictive" on public.festivals;
create policy "festivals_update_restrictive"
  on public.festivals
  as restrictive
  for update
  to authenticated
  using (public.can_edit_festival(id))
  with check (public.can_edit_festival(id));

drop policy if exists "festivals_delete_restrictive" on public.festivals;
create policy "festivals_delete_restrictive"
  on public.festivals
  as restrictive
  for delete
  to authenticated
  using (public.can_edit_festival(id));

-- Scoped per command (not FOR ALL): a FOR ALL restrictive policy would also
-- apply to SELECT and hide rows the existing read policies expose.
drop policy if exists "festival_events_write_restrictive" on public.festival_events;
drop policy if exists "festival_events_insert_restrictive" on public.festival_events;
create policy "festival_events_insert_restrictive"
  on public.festival_events
  as restrictive
  for insert
  to authenticated
  with check (public.can_edit_festival(festival_id));

drop policy if exists "festival_events_update_restrictive" on public.festival_events;
create policy "festival_events_update_restrictive"
  on public.festival_events
  as restrictive
  for update
  to authenticated
  using (public.can_edit_festival(festival_id))
  with check (public.can_edit_festival(festival_id));

drop policy if exists "festival_events_delete_restrictive" on public.festival_events;
create policy "festival_events_delete_restrictive"
  on public.festival_events
  as restrictive
  for delete
  to authenticated
  using (public.can_edit_festival(festival_id));
