-- Ingestion no longer creates artists: one scraper pass would add hundreds of unmoderated names.
-- Artists are created on approval. Also adds a bulk approval for well-confirmed shows.
-- Backward compatible: same signatures and return shape (artists_created is always 0).

-- ─── 1. Ingestion RPC ───────────────────────────────────────────────────────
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
  r_inserted int := 0; r_duplicates int := 0; r_matched int := 0; r_invalid int := 0;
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

    -- Artist: only match the catalogue by normalised name (verified first). Unknown names stay on the
    -- staging row with a null artist_id; the artist is created when a moderator approves.
    v_artist_id := null;
    select a.id into v_artist_id from public.artists a
      where public.discovery_key(a.name) = v_akey
      order by (a.status = 'verified') desc, a.created_at limit 1;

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
                            'invalid', r_invalid, 'artists_created', 0);
end;
$$;

-- ─── 2. Approval creates the artist when ingestion found none ───────────────
create or replace function public.review_discovered_event(p_id uuid, p_approve boolean)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  d public.discovered_events%rowtype;
  v_venue_id uuid; v_event_id uuid; v_artist_id uuid;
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

  v_artist_id := d.artist_id;
  if v_artist_id is null then
    -- Serialise approvals of the same new name so it is created only once.
    perform pg_advisory_xact_lock(hashtext('discovery_artist:' || d.artist_key));
    select a.id into v_artist_id from public.artists a
      where public.discovery_key(a.name) = d.artist_key
      order by (a.status = 'verified') desc, a.created_at limit 1;
    if v_artist_id is null then
      insert into public.artists (name, status) values (d.artist_name, 'unverified') returning id into v_artist_id;
    end if;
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
  insert into public.lineups (event_id, artist_id, is_headliner) values (v_event_id, v_artist_id, true);
  update public.discovered_events
    set status = 'approved', matched_event_id = v_event_id, artist_id = v_artist_id
    where id = p_id;
  return v_event_id;
end;
$$;

-- ─── 3. Bulk approval ───────────────────────────────────────────────────────
-- Approves, among p_ids, the pending shows that are confirmed by two or more sources and whose artist
-- is already verified. Eligibility is re-checked here, each approval goes through
-- review_discovered_event and is audited like a single one. Rows that do not qualify stay pending.
create or replace function public.approve_confirmed_discovered_events(p_ids uuid[])
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  d public.discovered_events%rowtype;
  v_event_id uuid;
  v_approved jsonb := '[]'::jsonb;
begin
  if not public.is_moderator() then
    raise exception 'insufficient_privilege' using errcode = '42501';
  end if;
  if p_ids is null or cardinality(p_ids) > 500 then
    raise exception 'at most 500 ids per call' using errcode = '22023';
  end if;

  for d in
    select e.* from public.discovered_events e
      join public.artists a on a.id = e.artist_id and a.status = 'verified'
      where e.id = any(p_ids) and e.status = 'pending' and e.starts_at >= now() - interval '1 day'
      order by e.event_day, e.first_seen_at, e.id
      for update of e
  loop
    -- Sources of this show: its own evidence plus other rows for the same artist and day.
    if (
      select count(distinct lower(x.source)) from (
        select o.source from public.discovered_events o
          where o.artist_key = d.artist_key and o.event_day = d.event_day and o.status <> 'rejected'
        union all
        select s.source from public.discovered_event_sources s
          join public.discovered_events o on o.id = s.discovered_event_id
          where o.artist_key = d.artist_key and o.event_day = d.event_day and o.status <> 'rejected'
      ) x
    ) < 2 then
      continue;
    end if;

    -- Never publish a second event for the same artist and day; a moderator decides those by hand.
    if exists (
      select 1 from public.events ev
        join public.lineups l on l.event_id = ev.id and l.artist_id = d.artist_id
        where (ev.date at time zone 'America/Argentina/Buenos_Aires')::date = d.event_day
    ) then
      continue;
    end if;

    v_event_id := public.review_discovered_event(d.id, true);
    insert into public.admin_audit_log (actor_id, action, target_type, target_id, metadata)
      values (auth.uid(), 'approve_discovered_event', 'discovered_events', d.id::text,
              jsonb_build_object('approved_event_id', v_event_id, 'bulk', true));
    v_approved := v_approved || to_jsonb(d.id);
  end loop;

  return jsonb_build_object('approved', v_approved);
end;
$$;

revoke execute on function public.approve_confirmed_discovered_events(uuid[]) from public, anon;
grant execute on function public.approve_confirmed_discovered_events(uuid[]) to authenticated;
