-- Tests for raw_title, discovered_event_sources multi-source evidence, and venue_website ingestion.
begin;
select plan(8);

insert into public.discovery_ingest_keys (secret_hash, label)
values (encode(sha256(convert_to('test-secret-0123456789-0123456789-abcd', 'utf8')), 'hex'), 'test');

insert into public.venues (id, name, city, status, website) values
  ('c0000000-3333-0000-0000-000000000001', 'Estadio Obras', 'Buenos Aires', 'verified', null),
  ('c0000000-3333-0000-0000-000000000002', 'Luna Park', 'Buenos Aires', 'verified', 'https://www.lunapark.com.ar');

-- 1. Backward-compatible payload without raw_title or venue_website
select is(
  (public.ingest_discovered_events(
    'test-secret-0123456789-0123456789-abcd',
    jsonb_build_array(jsonb_build_object(
      'artist', 'El Mató',
      'venue', 'Estadio Obras',
      'city', 'Buenos Aires',
      'starts_at', ((current_date + 30) + time '21:00') at time zone 'America/Argentina/Buenos_Aires',
      'source', 'fuente-a',
      'source_url', 'https://source-a.example.com/concerts/12345'
    ))
  )->>'inserted')::int,
  1,
  'ingest without raw_title or venue_website still inserts'
);

select is(
  (select raw_title from public.discovered_events where source_url = 'https://source-a.example.com/concerts/12345'),
  null,
  'raw_title is null when omitted'
);

-- 2. Second source for same artist+venue+day records extra source in discovered_event_sources,
--    backfills raw_title, and fills empty venue.website
select is(
  (public.ingest_discovered_events(
    'test-secret-0123456789-0123456789-abcd',
    jsonb_build_array(jsonb_build_object(
      'artist', 'El Mató',
      'raw_title', 'El Mató a un Policía Motorizado - Noche en Obras',
      'venue', 'Estadio Obras',
      'venue_website', 'https://www.estadioobras.com.ar',
      'city', 'Buenos Aires',
      'starts_at', ((current_date + 30) + time '21:00') at time zone 'America/Argentina/Buenos_Aires',
      'source', 'fuente-b',
      'source_url', 'https://source-b.example.com/event/el-mato-obras'
    ))
  )->>'duplicates')::int,
  1,
  'second source for same artist+venue+day counts as duplicate'
);

select is(
  (select raw_title from public.discovered_events where source_url = 'https://source-a.example.com/concerts/12345'),
  'El Mató a un Policía Motorizado - Noche en Obras',
  'duplicate ingest backfills raw_title when previously null'
);

select is(
  (select count(*)::int from public.discovered_event_sources s
   join public.discovered_events d on d.id = s.discovered_event_id
   where d.source_url = 'https://source-a.example.com/concerts/12345'),
  2,
  'both sources are recorded in discovered_event_sources'
);

select is(
  (select website from public.venues where id = 'c0000000-3333-0000-0000-000000000001'),
  'https://www.estadioobras.com.ar',
  'venue_website fills venues.website when null'
);

-- 3. Existing venue website is never overwritten
select is(
  (public.ingest_discovered_events(
    'test-secret-0123456789-0123456789-abcd',
    jsonb_build_array(jsonb_build_object(
      'artist', 'Divididos',
      'raw_title', 'Divididos en el Luna',
      'venue', 'Luna Park',
      'venue_website', 'https://evil.example.com',
      'city', 'Buenos Aires',
      'starts_at', ((current_date + 35) + time '21:00') at time zone 'America/Argentina/Buenos_Aires',
      'source', 'fuente-c',
      'source_url', 'https://source-c.example.com/divididos/luna-park'
    ))
  )->>'inserted')::int,
  1,
  'inserts event with existing venue website'
);

select is(
  (select website from public.venues where id = 'c0000000-3333-0000-0000-000000000002'),
  'https://www.lunapark.com.ar',
  'existing venues.website is not overwritten'
);

select * from finish();
rollback;
