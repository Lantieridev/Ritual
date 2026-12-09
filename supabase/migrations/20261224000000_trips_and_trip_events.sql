-- Trips: group consecutive shows as a trip with optional shared expenses (#14)

create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists idx_trips_user_id on public.trips(user_id);

alter table public.trips enable row level security;

create policy "Require second factor on trips"
  on public.trips as restrictive
  for all
  to authenticated
  using (public.mfa_satisfied())
  with check (public.mfa_satisfied());

create policy "Users can view their own trips"
  on public.trips for select
  to authenticated
  using (auth.uid() = user_id);

create policy "Users can insert their own trips"
  on public.trips for insert
  to authenticated
  with check (auth.uid() = user_id and public.mfa_satisfied());

create policy "Users can update their own trips"
  on public.trips for update
  to authenticated
  using (auth.uid() = user_id and public.mfa_satisfied())
  with check (auth.uid() = user_id and public.mfa_satisfied());

create policy "Users can delete their own trips"
  on public.trips for delete
  to authenticated
  using (auth.uid() = user_id and public.mfa_satisfied());

create table if not exists public.trip_events (
  trip_id uuid not null references public.trips(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (trip_id, event_id)
);

create index if not exists idx_trip_events_event_id on public.trip_events(event_id);

alter table public.trip_events enable row level security;

create policy "Require second factor on trip_events"
  on public.trip_events as restrictive
  for all
  to authenticated
  using (public.mfa_satisfied())
  with check (public.mfa_satisfied());

create policy "Users can view their own trip events"
  on public.trip_events for select
  to authenticated
  using (
    exists (
      select 1 from public.trips
      where trips.id = trip_events.trip_id and trips.user_id = auth.uid()
    )
  );

create policy "Users can insert their own trip events"
  on public.trip_events for insert
  to authenticated
  with check (
    public.mfa_satisfied()
    and exists (
      select 1 from public.trips
      where trips.id = trip_events.trip_id and trips.user_id = auth.uid()
    )
  );

create policy "Users can delete their own trip events"
  on public.trip_events for delete
  to authenticated
  using (
    public.mfa_satisfied()
    and exists (
      select 1 from public.trips
      where trips.id = trip_events.trip_id and trips.user_id = auth.uid()
    )
  );

alter table public.expenses
  add column if not exists trip_id uuid references public.trips(id) on delete set null;

create index if not exists idx_expenses_trip_id on public.expenses(trip_id);
