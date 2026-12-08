-- Demo account hardening (follow-up to 20261209000000_demo_user.sql).
--
-- 1. Catalog writes: the demo session is a shared, public login, so anything it
--    writes to the shared catalog must stay inside the demo sandbox. A trigger
--    forces `is_demo = true` on its inserts and refuses updates/deletes of real
--    rows. Other sessions can never set or clear the flag, so the nightly reset
--    (which wipes `is_demo = true`) can never delete another user's row.
-- 2. Child tables of demo parents (lineups, festival_events) get the same
--    restrictive visibility as their parents, plus write guards: demo ids are
--    deterministic (UUIDv5 from a public namespace), so they are guessable.
-- 3. Storage: the demo session cannot upload or overwrite files (zero quota).
-- 4. cron_locks: a lease so the demo reset cron is single-flight. PostgREST
--    pools connections, so session advisory locks cannot span two RPC calls.

-- ─── helpers (bypass RLS so a hidden parent still counts as demo) ───────────
create or replace function public.is_demo_event(p_event_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select e.is_demo from public.events e where e.id = p_event_id), false)
$$;

create or replace function public.is_demo_festival(p_festival_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select f.is_demo from public.festivals f where f.id = p_festival_id), false)
$$;

revoke execute on function public.is_demo_event(uuid) from public;
revoke execute on function public.is_demo_festival(uuid) from public;
grant execute on function public.is_demo_event(uuid) to anon, authenticated, service_role;
grant execute on function public.is_demo_festival(uuid) to anon, authenticated, service_role;

-- ─── 1. catalog write guard ────────────────────────────────────────────────
create or replace function public.guard_demo_catalog_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- service_role, migrations and seeds manage the flag themselves.
  if public.is_trusted_session() then
    return coalesce(new, old);
  end if;

  if public.is_demo_session() then
    if tg_op = 'INSERT' then
      new.is_demo := true;
      return new;
    end if;
    if not old.is_demo then
      raise exception 'the demo account cannot modify real catalog rows'
        using errcode = 'insufficient_privilege';
    end if;
    if tg_op = 'UPDATE' then
      new.is_demo := true;
      return new;
    end if;
    return old;
  end if;

  -- Any other session can neither create demo rows nor flip the flag.
  if tg_op = 'INSERT' then
    new.is_demo := false;
    return new;
  elsif tg_op = 'UPDATE' then
    new.is_demo := old.is_demo;
    return new;
  end if;
  return old;
end;
$$;

revoke execute on function public.guard_demo_catalog_write() from public, anon, authenticated;

drop trigger if exists guard_demo_catalog_write on public.artists;
create trigger guard_demo_catalog_write before insert or update or delete on public.artists
  for each row execute function public.guard_demo_catalog_write();
drop trigger if exists guard_demo_catalog_write on public.venues;
create trigger guard_demo_catalog_write before insert or update or delete on public.venues
  for each row execute function public.guard_demo_catalog_write();
drop trigger if exists guard_demo_catalog_write on public.events;
create trigger guard_demo_catalog_write before insert or update or delete on public.events
  for each row execute function public.guard_demo_catalog_write();
drop trigger if exists guard_demo_catalog_write on public.festivals;
create trigger guard_demo_catalog_write before insert or update or delete on public.festivals
  for each row execute function public.guard_demo_catalog_write();

-- ─── 2. child tables of demo parents ───────────────────────────────────────
create policy "Hide demo lineups from everyone else"
  on public.lineups as restrictive for select to anon, authenticated
  using (public.is_demo_session() or not public.is_demo_event(event_id));

create policy "Only the demo session writes demo lineups"
  on public.lineups as restrictive for insert to anon, authenticated
  with check (public.is_demo_session() = public.is_demo_event(event_id));

create policy "Only the demo session updates demo lineups"
  on public.lineups as restrictive for update to anon, authenticated
  using (public.is_demo_session() = public.is_demo_event(event_id))
  with check (public.is_demo_session() = public.is_demo_event(event_id));

create policy "Only the demo session deletes demo lineups"
  on public.lineups as restrictive for delete to anon, authenticated
  using (public.is_demo_session() = public.is_demo_event(event_id));

create policy "Hide demo festival_events from everyone else"
  on public.festival_events as restrictive for select to anon, authenticated
  using (public.is_demo_session() or not (public.is_demo_festival(festival_id) or public.is_demo_event(event_id)));

create policy "Only the demo session writes demo festival_events"
  on public.festival_events as restrictive for insert to anon, authenticated
  with check (
    public.is_demo_session() = public.is_demo_festival(festival_id)
    and public.is_demo_session() = public.is_demo_event(event_id)
  );

create policy "Only the demo session deletes demo festival_events"
  on public.festival_events as restrictive for delete to anon, authenticated
  using (
    public.is_demo_session() = public.is_demo_festival(festival_id)
    and public.is_demo_session() = public.is_demo_event(event_id)
  );

-- ─── 3. storage: zero quota for the demo session ───────────────────────────
drop policy if exists "Demo session cannot upload" on storage.objects;
create policy "Demo session cannot upload"
  on storage.objects as restrictive for insert to authenticated
  with check (not public.is_demo_session());

drop policy if exists "Demo session cannot overwrite" on storage.objects;
create policy "Demo session cannot overwrite"
  on storage.objects as restrictive for update to authenticated
  using (not public.is_demo_session())
  with check (not public.is_demo_session());

-- ─── 4. single-flight lease for crons ──────────────────────────────────────
create table if not exists public.cron_locks (
  name text primary key,
  locked_until timestamptz not null
);

alter table public.cron_locks enable row level security;
revoke all on table public.cron_locks from public, anon, authenticated;

-- True when the caller now holds the lease; false when another run holds it.
create or replace function public.try_cron_lock(p_name text, p_ttl_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  acquired boolean;
begin
  insert into public.cron_locks as l (name, locked_until)
  values (p_name, now() + make_interval(secs => p_ttl_seconds))
  on conflict (name) do update
    set locked_until = excluded.locked_until
    where l.locked_until < now()
  returning true into acquired;
  return coalesce(acquired, false);
end;
$$;

create or replace function public.release_cron_lock(p_name text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.cron_locks where name = p_name;
$$;

revoke execute on function public.try_cron_lock(text, integer) from public, anon, authenticated;
revoke execute on function public.release_cron_lock(text) from public, anon, authenticated;
grant execute on function public.try_cron_lock(text, integer) to service_role;
grant execute on function public.release_cron_lock(text) to service_role;
