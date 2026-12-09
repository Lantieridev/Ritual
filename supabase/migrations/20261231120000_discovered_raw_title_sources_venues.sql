-- Store original scraped title (raw_title), per-source evidence for deduped events,
-- and optional venue_website updates during ingestion.

-- ─── 1. raw_title on discovered_events ──────────────────────────────────────
alter table public.discovered_events
  add column if not exists raw_title text check (char_length(raw_title) <= 200);

-- ─── 2. Per-source evidence table ───────────────────────────────────────────
create table if not exists public.discovered_event_sources (
  discovered_event_id uuid not null references public.discovered_events(id) on delete cascade,
  source text not null check (char_length(source) between 1 and 60),
  source_url text not null check (source_url ~* '^https?://' and char_length(source_url) <= 500),
  raw_title text check (char_length(raw_title) <= 200),
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  primary key (discovered_event_id, source_url)
);

create index if not exists discovered_event_sources_event_idx
  on public.discovered_event_sources (discovered_event_id);

alter table public.discovered_event_sources enable row level security;
revoke all on public.discovered_event_sources from public, anon, authenticated;
grant select on public.discovered_event_sources to anon, authenticated;

create policy "Read discovered event sources"
  on public.discovered_event_sources for select to anon, authenticated
  using (
    exists (
      select 1 from public.discovered_events d
      where d.id = discovered_event_id
        and (d.status = 'pending' or (select public.is_moderator()))
    )
  );

-- Backfill existing discovered_events into discovered_event_sources
insert into public.discovered_event_sources (discovered_event_id, source, source_url, raw_title, first_seen_at, last_seen_at)
select id, source, source_url, raw_title, first_seen_at, last_seen_at
from public.discovered_events
on conflict (discovered_event_id, source_url) do nothing;

-- ─── 3. Updated ingestion RPC ───────────────────────────────────────────────
create or replace function public.ingest_discovered_events(p_secret text, p_events jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  item jsonb;
  v_artist text; v_venue text; v_city text; v_ticket text; v_source text; v_url text;
  v_raw_title text; v_venue_website text;
  v_starts timestamptz; v_day date;
  v_akey text; v_vkey text;
  v_artist_id uuid; v_event_id uuid; v_existing uuid;
  v_new_artists int := 0;
  r_inserted int := 0; r_duplicates int := 0; r_matched int := 0; r_invalid int := 0; r_artists int := 0;
begin
  if p_secret is null or char_length(p_secret) < 32 or not exists (
    select 1 from public.discovery_ingest_keys k
    where k.revoked_at is null
      and k.secret_hash = encode(sha256(convert_to(p_secret, 'utf8')), 'hex')
  ) then
    raise exception 'invalid_ingest_secret' using errcode = '42501';
  end if;

  if p_events is null or jsonb_typeof(p_events) <> 'array' or jsonb_array_length(p_events) > 200 then
    raise exception 'events must be a JSON array of at most 200 items' using errcode = '22023';
  end if;

  for item in select * from jsonb_array_elements(p_events) loop
    begin
      if jsonb_typeof(item) <> 'object' then raise exception 'bad item'; end if;
      v_artist := nullif(btrim(item->>'artist'), '');
      v_venue := nullif(btrim(item->>'venue'), '');
      v_city := nullif(btrim(item->>'city'), '');
      v_ticket := nullif(btrim(item->>'ticket_url'), '');
      v_source := nullif(btrim(item->>'source'), '');
      v_url := nullif(btrim(item->>'source_url'), '');
      v_raw_title := left(nullif(btrim(item->>'raw_title'), ''), 200);
      v_venue_website := nullif(btrim(item->>'venue_website'), '');
      if v_venue_website is not null and (v_venue_website !~* '^https?://' or char_length(v_venue_website) > 500) then
        v_venue_website := null;
      end if;
      v_starts := (item->>'starts_at')::timestamptz;
      if v_artist is null or v_source is null or v_url is null or v_starts is null
         or char_length(v_artist) > 120 or char_length(coalesce(v_venue, '')) > 120
         or char_length(coalesce(v_city, '')) > 80 or char_length(v_source) > 60
         or v_url !~* '^https?://' or char_length(v_url) > 500
         or (v_ticket is not null and (v_ticket !~* '^https?://' or char_length(v_ticket) > 500))
         or v_starts < now() - interval '1 day' or v_starts > now() + interval '2 years' then
        raise exception 'bad item';
      end if;
    exception when others then
      r_invalid := r_invalid + 1;
      continue;
    end;

    v_day := (v_starts at time zone 'America/Argentina/Buenos_Aires')::date;
    v_akey := public.discovery_key(v_artist);
    v_vkey := public.discovery_key(v_venue);
    if v_akey = '' then r_invalid := r_invalid + 1; continue; end if;

    -- Fill venue website only when the venue has none.
    if v_venue_website is not null and v_vkey <> '' then
      update public.venues
        set website = v_venue_website
        where public.discovery_key(name) = v_vkey
          and (website is null or btrim(website) = '');
    end if;

    -- Duplicate by URL or by (artist, venue, day): refresh metadata and record source evidence.
    select d.id into v_existing from public.discovered_events d
      where d.source_url = v_url
         or (d.artist_key = v_akey and d.venue_key = v_vkey and d.event_day = v_day)
      limit 1;
    if v_existing is not null then
      update public.discovered_events
        set last_seen_at = now(),
            ticket_url = coalesce(ticket_url, v_ticket),
            raw_title = coalesce(raw_title, v_raw_title)
        where id = v_existing;

      insert into public.discovered_event_sources (discovered_event_id, source, source_url, raw_title)
      values (v_existing, v_source, v_url, v_raw_title)
      on conflict (discovered_event_id, source_url) do update
        set last_seen_at = now(),
            raw_title = coalesce(public.discovered_event_sources.raw_title, excluded.raw_title);

      r_duplicates := r_duplicates + 1;
      continue;
    end if;

    -- Artist: match the catalogue by normalised name (verified first); unknown ones enter as 'unverified'.
    select a.id into v_artist_id from public.artists a
      where public.discovery_key(a.name) = v_akey
      order by (a.status = 'verified') desc, a.created_at limit 1;
    if v_artist_id is null and v_new_artists < 50 then
      insert into public.artists (name, status) values (v_artist, 'unverified') returning id into v_artist_id;
      v_new_artists := v_new_artists + 1;
      r_artists := r_artists + 1;
    end if;

    -- Already in the catalogue? Link it and leave the event untouched.
    v_event_id := null;
    if v_artist_id is not null then
      select e.id into v_event_id
        from public.events e
        join public.lineups l on l.event_id = e.id and l.artist_id = v_artist_id
        left join public.venues v on v.id = e.venue_id
        where (e.date at time zone 'America/Argentina/Buenos_Aires')::date = v_day
          and (v_vkey = '' or v.id is null or public.discovery_key(v.name) = v_vkey)
        order by (e.status = 'verified') desc limit 1;
    end if;

    insert into public.discovered_events
      (artist_name, raw_title, artist_id, venue_name, city, starts_at, event_day, ticket_url, source, source_url,
       artist_key, venue_key, status, matched_event_id)
    values
      (v_artist, v_raw_title, v_artist_id, v_venue, v_city, v_starts, v_day, v_ticket, v_source, v_url,
       v_akey, v_vkey, case when v_event_id is null then 'pending' else 'matched' end, v_event_id)
    returning id into v_existing;

    insert into public.discovered_event_sources (discovered_event_id, source, source_url, raw_title)
    values (v_existing, v_source, v_url, v_raw_title)
    on conflict (discovered_event_id, source_url) do nothing;

    if v_event_id is null then r_inserted := r_inserted + 1; else r_matched := r_matched + 1; end if;
  end loop;

  return jsonb_build_object('inserted', r_inserted, 'duplicates', r_duplicates, 'matched', r_matched,
                            'invalid', r_invalid, 'artists_created', r_artists);
end;
$$;
