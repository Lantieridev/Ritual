-- Discovered events (ADR 0010): shows found by an external scraper land in a staging table,
-- never in public.events, and only through a SECURITY DEFINER RPC guarded by a hashed secret.
-- Additive only (expand step, docs/migrations.md): new tables and functions, nothing existing changes.

-- ─── 1. Normalisation helper (same rules as moto/concerts.py normalize) ──────
create or replace function public.discovery_key(p_text text)
returns text
language sql
immutable
set search_path = ''
as $$
  select trim(regexp_replace(
    translate(lower(coalesce(p_text, '')), 'áéíóúüñàèìòùâêîôûäëïö', 'aeiouunaeiouaeiouaeio'),
    '[^a-z0-9]+', ' ', 'g'));
$$;

-- ─── 2. Ingestion secrets: only the SHA-256 of the secret is stored ─────────
create table public.discovery_ingest_keys (
  secret_hash text primary key check (secret_hash ~ '^[0-9a-f]{64}$'),
  label text not null default 'moto',
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
alter table public.discovery_ingest_keys enable row level security;
revoke all on public.discovery_ingest_keys from public, anon, authenticated;

-- ─── 3. Staging table ───────────────────────────────────────────────────────
create table public.discovered_events (
  id uuid primary key default gen_random_uuid(),
  artist_name text not null check (char_length(artist_name) between 1 and 120),
  artist_id uuid references public.artists(id) on delete set null,
  venue_name text check (char_length(venue_name) <= 120),
  city text check (char_length(city) <= 80),
  starts_at timestamptz not null,
  event_day date not null,
  ticket_url text check (ticket_url is null or (ticket_url ~* '^https?://' and char_length(ticket_url) <= 500)),
  source text not null check (char_length(source) between 1 and 60),
  source_url text not null check (source_url ~* '^https?://' and char_length(source_url) <= 500),
  artist_key text not null,
  venue_key text not null default '',
  status text not null default 'pending' check (status in ('pending', 'matched', 'approved', 'rejected')),
  matched_event_id uuid references public.events(id) on delete set null,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create unique index discovered_events_source_url_key on public.discovered_events (source_url);
create unique index discovered_events_natural_key on public.discovered_events (artist_key, venue_key, event_day);
create index discovered_events_status_day_idx on public.discovered_events (status, event_day);

alter table public.discovered_events enable row level security;
revoke all on public.discovered_events from public, anon, authenticated;
grant select on public.discovered_events to anon, authenticated;

-- Everyone sees the ones still "por confirmar"; moderators see all. No insert/update/delete policy exists.
create policy "Read pending discovered events"
  on public.discovered_events for select to anon, authenticated
  using (status = 'pending' or (select public.is_moderator()));

-- ─── 4. Ingestion RPC ───────────────────────────────────────────────────────
create or replace function public.ingest_discovered_events(p_secret text, p_events jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  item jsonb;
  v_artist text; v_venue text; v_city text; v_ticket text; v_source text; v_url text;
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

    -- Duplicate by URL or by (artist, venue, day): only refresh what we saw, never anything else.
    select d.id into v_existing from public.discovered_events d
      where d.source_url = v_url
         or (d.artist_key = v_akey and d.venue_key = v_vkey and d.event_day = v_day)
      limit 1;
    if v_existing is not null then
      update public.discovered_events
        set last_seen_at = now(), ticket_url = coalesce(ticket_url, v_ticket)
        where id = v_existing;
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
      (artist_name, artist_id, venue_name, city, starts_at, event_day, ticket_url, source, source_url,
       artist_key, venue_key, status, matched_event_id)
    values
      (v_artist, v_artist_id, v_venue, v_city, v_starts, v_day, v_ticket, v_source, v_url,
       v_akey, v_vkey, case when v_event_id is null then 'pending' else 'matched' end, v_event_id);
    if v_event_id is null then r_inserted := r_inserted + 1; else r_matched := r_matched + 1; end if;
  end loop;

  return jsonb_build_object('inserted', r_inserted, 'duplicates', r_duplicates, 'matched', r_matched,
                            'invalid', r_invalid, 'artists_created', r_artists);
end;
$$;

revoke execute on function public.ingest_discovered_events(text, jsonb) from public;
grant execute on function public.ingest_discovered_events(text, jsonb) to anon, authenticated;

-- ─── 5. Moderator decision ──────────────────────────────────────────────────
create or replace function public.review_discovered_event(p_id uuid, p_approve boolean)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  d public.discovered_events%rowtype;
  v_venue_id uuid; v_event_id uuid;
begin
  if not public.is_moderator() then
    raise exception 'insufficient_privilege' using errcode = '42501';
  end if;
  select * into d from public.discovered_events where id = p_id and status = 'pending' for update;
  if not found then
    raise exception 'discovered event not found or already reviewed' using errcode = 'P0002';
  end if;
  if not p_approve then
    update public.discovered_events set status = 'rejected' where id = p_id;
    return null;
  end if;

  if d.venue_key <> '' then
    select v.id into v_venue_id from public.venues v
      where public.discovery_key(v.name) = d.venue_key
      order by (v.status = 'verified') desc limit 1;
    if v_venue_id is null then
      insert into public.venues (name, city, country, status)
        values (d.venue_name, d.city, 'AR', 'verified') returning id into v_venue_id;
    end if;
  end if;
  insert into public.events (name, date, venue_id, ticket_url, status)
    values (d.artist_name, d.starts_at, v_venue_id, d.ticket_url, 'verified') returning id into v_event_id;
  if d.artist_id is not null then
    insert into public.lineups (event_id, artist_id, is_headliner) values (v_event_id, d.artist_id, true);
  end if;
  update public.discovered_events set status = 'approved', matched_event_id = v_event_id where id = p_id;
  return v_event_id;
end;
$$;

revoke execute on function public.review_discovered_event(uuid, boolean) from public;
grant execute on function public.review_discovered_event(uuid, boolean) to authenticated;
