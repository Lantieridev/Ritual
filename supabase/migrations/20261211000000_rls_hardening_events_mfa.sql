-- RLS hardening: #168 (who may edit catalog events) and #166 (second factor
-- enforced by the database, not only by the app proxy).

-- ─── #166: second factor ────────────────────────────────────────────────────
-- True unless the caller enrolled a verified factor and this session is still
-- aal1. The demo account is exempt, as in the app (src/core/auth/mfa.ts).
create or replace function public.mfa_satisfied()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select auth.jwt() ->> 'aal') = 'aal2', false)
      or public.is_demo_session()
      or not exists (
        select 1 from auth.mfa_factors f
        where f.user_id = (select auth.uid()) and f.status = 'verified'
      )
$$;

revoke execute on function public.mfa_satisfied() from public;
grant execute on function public.mfa_satisfied() to anon, authenticated, service_role;

-- is_moderator(), assign_user_role(), the merge/approve RPCs and the role
-- trigger all resolve the role here, so an aal1 session loses those powers.
create or replace function public.get_user_role(user_id uuid)
returns public.user_role
language sql
stable
security definer
set search_path = public
as $$
  select p.role from public.profiles p
  where p.id = user_id
    and (public.is_trusted_session()
         or (user_id = (select auth.uid()) and public.mfa_satisfied()));
$$;

-- These only filtered by auth.uid() and bypassed RLS. As invoker they obey it.
alter function public.get_expenses_summary(uuid) security invoker;
do $$
declare fn regprocedure;
begin
  for fn in select oid::regprocedure from pg_proc
    where pronamespace = 'public'::regnamespace and proname = 'get_venue_artist_spend_estimate'
  loop
    execute format('alter function %s security invoker', fn);
  end loop;
end $$;

-- Restrictive policies are ANDed with the permissive ones: they only narrow.
-- Private tables: no reads or writes without the second factor.
do $$
declare t text;
begin
  foreach t in array array[
    'attendance', 'checklist_template_items', 'event_checklist_checks',
    'event_checklist_items', 'event_messages', 'expense_splits', 'expenses',
    'festival_attendance', 'lastfm_imports', 'notification_preferences',
    'notifications', 'taste_profiles', 'user_preferences', 'wishlist'
  ] loop
    execute format(
      'create policy "Require second factor" on public.%I as restrictive for all to authenticated
         using ((select public.mfa_satisfied())) with check ((select public.mfa_satisfied()))', t);
  end loop;

  -- Publicly readable tables and storage: only writes need it.
  foreach t in array array[
    'public.artists', 'public.venues', 'public.events', 'public.lineups',
    'public.festivals', 'public.festival_events', 'public.venue_tips',
    'public.profiles', 'public.event_photos', 'storage.objects'
  ] loop
    execute format(
      'create policy "Require second factor to insert" on %s as restrictive for insert to authenticated
         with check ((select public.mfa_satisfied()))', t);
    execute format(
      'create policy "Require second factor to update" on %s as restrictive for update to authenticated
         using ((select public.mfa_satisfied())) with check ((select public.mfa_satisfied()))', t);
    execute format(
      'create policy "Require second factor to delete" on %s as restrictive for delete to authenticated
         using ((select public.mfa_satisfied()))', t);
  end loop;
end $$;

-- ─── #168: who may edit an event, its lineup and ticket link ────────────────
-- Moderators/admins: any event. Creators: their own while it is unverified.
-- Nobody else; a verified row is frozen for non-moderators.
create or replace function public.can_edit_event(p_event_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.mfa_satisfied() and (
    public.is_moderator()
    or exists (
      select 1 from public.events e
      where e.id = p_event_id
        and e.created_by = (select auth.uid())
        and e.status = 'unverified'
    )
  )
$$;

revoke execute on function public.can_edit_event(uuid) from public, anon;
grant execute on function public.can_edit_event(uuid) to authenticated, service_role;

drop policy if exists "Allow update events" on public.events;
create policy "Creator or moderator updates events"
  on public.events for update to authenticated
  using ((select public.is_moderator()) or (created_by = (select auth.uid()) and status = 'unverified'))
  with check ((select public.is_moderator()) or (created_by = (select auth.uid()) and status = 'unverified'));

drop policy if exists "Allow insert lineups" on public.lineups;
create policy "Creator or moderator inserts lineups"
  on public.lineups for insert to authenticated
  with check (public.can_edit_event(event_id));

drop policy if exists "Allow delete lineups" on public.lineups;
create policy "Creator or moderator deletes lineups"
  on public.lineups for delete to authenticated
  using (public.can_edit_event(event_id));

-- NOT VALID: existing rows are not scanned, every new write is checked.
alter table public.events
  add constraint events_ticket_url_http check (ticket_url is null or ticket_url ~* '^https?://') not valid;
