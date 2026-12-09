-- Track which artists of a festival lineup the user actually saw (#13).
-- The day (event_id) is inferred from festival_events -> lineups when not given.
-- Not applied to production by CI; the owner applies it by hand.

create table if not exists public.festival_attendance_artists (
  id uuid not null default gen_random_uuid() primary key,
  festival_id uuid not null references public.festivals(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  artist_id uuid not null references public.artists(id) on delete cascade,
  event_id uuid references public.events(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint festival_attendance_artists_unique unique (user_id, festival_id, artist_id)
);

create index if not exists festival_attendance_artists_festival_idx
  on public.festival_attendance_artists (festival_id);
create index if not exists festival_attendance_artists_artist_idx
  on public.festival_attendance_artists (artist_id);
create index if not exists festival_attendance_artists_event_idx
  on public.festival_attendance_artists (event_id);

alter table public.festival_attendance_artists enable row level security;

create policy "Owner manages own festival_attendance_artists"
  on public.festival_attendance_artists
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Infer the festival day for the artist when the client did not send one.
create or replace function public.festival_attendance_artists_infer_day()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.event_id is null then
    select fe.event_id into new.event_id
    from public.festival_events fe
    join public.lineups l on l.event_id = fe.event_id
    where fe.festival_id = new.festival_id
      and l.artist_id = new.artist_id
    order by fe.event_id
    limit 1;
  end if;
  return new;
end;
$$;

revoke all on function public.festival_attendance_artists_infer_day() from public, anon, authenticated;

create trigger festival_attendance_artists_infer_day
  before insert on public.festival_attendance_artists
  for each row execute function public.festival_attendance_artists_infer_day();

-- Same second-factor rule as every other private table (#166).
create policy "Require second factor" on public.festival_attendance_artists
  as restrictive for all to authenticated
  using ((select public.mfa_satisfied()))
  with check ((select public.mfa_satisfied()));
