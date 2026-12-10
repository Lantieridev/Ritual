-- Reviewed SQL for production: Los Fundamentalistas del Aire Acondicionado
-- 1) Public catalog: artist, venue, both April 2027 La Plata dates, and featured_events (first in hero slider).
-- 2) Demo account (is_demo = true): matching demo catalog rows + attendance ('going' for both April 2027 dates, 'went' for past shows).
-- Idempotent: upserts/inserts only; never deletes or updates unrelated rows.
-- NOT applied to production automatically; apply manually after review.

begin;

do $$
declare
  v_artist_id uuid;
  v_venue_id uuid;
  v_event_fri_id uuid;
  v_event_sat_id uuid;

  v_demo_user_id uuid;
  v_demo_artist_id uuid;
  v_demo_venue_id uuid;
  v_demo_fri_id uuid;
  v_demo_sat_id uuid;
  v_demo_past1_id uuid;
  v_demo_past2_id uuid;
begin
  -- =========================================================================
  -- 1. PUBLIC CATALOG & FEATURED EVENTS (Guest Home Hero / "Se viene" slider)
  -- =========================================================================

  -- Artist: reuse existing row by normalized name if present
  select id into v_artist_id
  from public.artists
  where is_demo = false
    and lower(trim(name)) = 'los fundamentalistas del aire acondicionado'
  limit 1;

  if v_artist_id is null then
    insert into public.artists (name, genre, status, is_demo)
    values ('Los Fundamentalistas del Aire Acondicionado', 'Rock', 'verified', false)
    returning id into v_artist_id;
  end if;

  -- Venue: reuse existing row by normalized name if present
  select id into v_venue_id
  from public.venues
  where is_demo = false
    and lower(trim(name)) like '%estadio único de la plata%'
  limit 1;

  if v_venue_id is null then
    insert into public.venues (name, address, city, country, status, is_demo)
    values (
      'Estadio Único de La Plata – Diego Armando Maradona',
      'Av. 25 y Av. 32',
      'La Plata',
      'Argentina',
      'verified',
      false
    )
    returning id into v_venue_id;
  end if;

  -- Event 1: Friday 16 April 2027, 20:30 ART (doors 17:00)
  select id into v_event_fri_id
  from public.events
  where is_demo = false
    and venue_id = v_venue_id
    and date = timestamptz '2027-04-16 20:30:00-03'
    and lower(trim(name)) like '%fundamentalistas%'
  limit 1;

  if v_event_fri_id is null then
    insert into public.events (name, date, venue_id, time_known, status, is_demo)
    values (
      'Los Fundamentalistas del Aire Acondicionado — Noche 1',
      timestamptz '2027-04-16 20:30:00-03',
      v_venue_id,
      true,
      'verified',
      false
    )
    returning id into v_event_fri_id;
  end if;

  -- Event 2: Saturday 17 April 2027, 20:30 ART (doors 17:00)
  select id into v_event_sat_id
  from public.events
  where is_demo = false
    and venue_id = v_venue_id
    and date = timestamptz '2027-04-17 20:30:00-03'
    and lower(trim(name)) like '%fundamentalistas%'
  limit 1;

  if v_event_sat_id is null then
    insert into public.events (name, date, venue_id, time_known, status, is_demo)
    values (
      'Los Fundamentalistas del Aire Acondicionado — Noche 2',
      timestamptz '2027-04-17 20:30:00-03',
      v_venue_id,
      true,
      'verified',
      false
    )
    returning id into v_event_sat_id;
  end if;

  -- Lineups
  insert into public.lineups (event_id, artist_id, is_headliner)
  values
    (v_event_fri_id, v_artist_id, true),
    (v_event_sat_id, v_artist_id, true)
  on conflict do nothing;

  -- Feature both events first in featured_events (display_order 0 and 1)
  insert into public.featured_events (event_id, display_order, is_active)
  values
    (v_event_fri_id, 0, true),
    (v_event_sat_id, 1, true)
  on conflict (event_id) do update
    set display_order = excluded.display_order,
        is_active = true,
        updated_at = now();

  -- =========================================================================
  -- 2. DEMO ACCOUNT (is_demo = true)
  -- =========================================================================

  select id into v_demo_user_id
  from auth.users
  where coalesce((raw_app_meta_data ->> 'is_demo')::boolean, false) = true
  limit 1;

  if v_demo_user_id is not null then
    -- Demo artist
    select id into v_demo_artist_id
    from public.artists
    where is_demo = true
      and lower(trim(name)) = 'los fundamentalistas del aire acondicionado'
    limit 1;

    if v_demo_artist_id is null then
      insert into public.artists (name, genre, status, is_demo)
      values ('Los Fundamentalistas del Aire Acondicionado', 'Rock', 'verified', true)
      returning id into v_demo_artist_id;
    end if;

    -- Demo venue
    select id into v_demo_venue_id
    from public.venues
    where is_demo = true
      and lower(trim(name)) like '%estadio único de la plata%'
    limit 1;

    if v_demo_venue_id is null then
      insert into public.venues (name, address, city, country, status, is_demo)
      values (
        'Estadio Único de La Plata – Diego Armando Maradona',
        'Av. 25 y Av. 32',
        'La Plata',
        'Argentina',
        'verified',
        true
      )
      returning id into v_demo_venue_id;
    end if;

    -- Demo upcoming events ('going' / Voy)
    select id into v_demo_fri_id
    from public.events
    where is_demo = true
      and venue_id = v_demo_venue_id
      and date = timestamptz '2027-04-16 20:30:00-03'
    limit 1;

    if v_demo_fri_id is null then
      insert into public.events (name, date, venue_id, time_known, status, is_demo)
      values (
        'Los Fundamentalistas del Aire Acondicionado — Noche 1',
        timestamptz '2027-04-16 20:30:00-03',
        v_demo_venue_id,
        true,
        'verified',
        true
      )
      returning id into v_demo_fri_id;
    end if;

    select id into v_demo_sat_id
    from public.events
    where is_demo = true
      and venue_id = v_demo_venue_id
      and date = timestamptz '2027-04-17 20:30:00-03'
    limit 1;

    if v_demo_sat_id is null then
      insert into public.events (name, date, venue_id, time_known, status, is_demo)
      values (
        'Los Fundamentalistas del Aire Acondicionado — Noche 2',
        timestamptz '2027-04-17 20:30:00-03',
        v_demo_venue_id,
        true,
        'verified',
        true
      )
      returning id into v_demo_sat_id;
    end if;

    -- Demo past events ('went' / Fui)
    select id into v_demo_past1_id
    from public.events
    where is_demo = true
      and venue_id = v_demo_venue_id
      and date = timestamptz '2026-06-01 20:00:00-03'
    limit 1;

    if v_demo_past1_id is null then
      insert into public.events (name, date, venue_id, time_known, status, is_demo)
      values (
        'Los Fundamentalistas del Aire Acondicionado',
        timestamptz '2026-06-01 20:00:00-03',
        v_demo_venue_id,
        true,
        'verified',
        true
      )
      returning id into v_demo_past1_id;
    end if;

    select id into v_demo_past2_id
    from public.events
    where is_demo = true
      and venue_id = v_demo_venue_id
      and date = timestamptz '2025-10-15 20:00:00-03'
    limit 1;

    if v_demo_past2_id is null then
      insert into public.events (name, date, venue_id, time_known, status, is_demo)
      values (
        'Los Fundamentalistas del Aire Acondicionado',
        timestamptz '2025-10-15 20:00:00-03',
        v_demo_venue_id,
        true,
        'verified',
        true
      )
      returning id into v_demo_past2_id;
    end if;

    insert into public.lineups (event_id, artist_id, is_headliner)
    values
      (v_demo_fri_id, v_demo_artist_id, true),
      (v_demo_sat_id, v_demo_artist_id, true),
      (v_demo_past1_id, v_demo_artist_id, true),
      (v_demo_past2_id, v_demo_artist_id, true)
    on conflict do nothing;

    insert into public.attendance (user_id, event_id, status, rating, review, notes, zone, used_ear_protection)
    values
      (v_demo_user_id, v_demo_fri_id, 'going', null, null, 'Puertas 17:00, show 20:30.', null, null),
      (v_demo_user_id, v_demo_sat_id, 'going', null, null, 'Puertas 17:00, show 20:30.', null, null),
      (v_demo_user_id, v_demo_past1_id, 'went', 5, 'La misa en La Plata, noche inolvidable. (Reseña de muestra.)', 'Campo, llegamos temprano.', 'Campo', true),
      (v_demo_user_id, v_demo_past2_id, 'went', 5, 'Tembló todo el estadio desde el primer acorde. (Reseña de muestra.)', 'Remera de la gira.', 'Campo', true)
    on conflict (user_id, event_id) do update
      set status = excluded.status,
          rating = excluded.rating,
          review = excluded.review,
          notes = excluded.notes,
          zone = excluded.zone,
          used_ear_protection = excluded.used_ear_protection;
  end if;
end $$;

commit;
