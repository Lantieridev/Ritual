-- Demo account ("Entrar como demo"): fake catalog rows owned by the demo user.
--
-- The demo user's data is seeded from the same fixtures as guest demo mode
-- (src/domains/demo/data.ts). Its catalog rows (artists, venues, events,
-- festivals) are shared tables, so they are flagged `is_demo` and hidden from
-- everyone except a session whose JWT carries app_metadata.is_demo = true.
-- Nothing here touches existing rows: the column defaults to false.

alter table public.artists add column if not exists is_demo boolean not null default false;
alter table public.venues add column if not exists is_demo boolean not null default false;
alter table public.events add column if not exists is_demo boolean not null default false;
alter table public.festivals add column if not exists is_demo boolean not null default false;

-- True only for the demo account's own session. app_metadata can only be set
-- server-side (service role / admin API), never by the user.
create or replace function public.is_demo_session()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'is_demo')::boolean, false)
$$;

grant execute on function public.is_demo_session() to anon, authenticated;

-- Restrictive policies are ANDed with the existing permissive ones, so they can
-- only hide rows: real data (is_demo = false) is unaffected.
create policy "Hide demo artists from everyone else"
  on public.artists as restrictive for select to anon, authenticated
  using (not is_demo or public.is_demo_session());

create policy "Hide demo venues from everyone else"
  on public.venues as restrictive for select to anon, authenticated
  using (not is_demo or public.is_demo_session());

create policy "Hide demo events from everyone else"
  on public.events as restrictive for select to anon, authenticated
  using (not is_demo or public.is_demo_session());

create policy "Hide demo festivals from everyone else"
  on public.festivals as restrictive for select to anon, authenticated
  using (not is_demo or public.is_demo_session());

create index if not exists events_is_demo_idx on public.events (is_demo) where is_demo;
create index if not exists artists_is_demo_idx on public.artists (is_demo) where is_demo;
create index if not exists venues_is_demo_idx on public.venues (is_demo) where is_demo;
create index if not exists festivals_is_demo_idx on public.festivals (is_demo) where is_demo;
