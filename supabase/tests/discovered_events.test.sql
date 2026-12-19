-- ADR 0010: ingest_discovered_events rejects a bad secret, dedupes, validates input and
-- never touches verified events; review_discovered_event is moderator-only.
begin;
select plan(17);

-- The "secret" is a test value; only its SHA-256 is stored, as in production.
insert into public.discovery_ingest_keys (secret_hash, label)
values (encode(sha256(convert_to('test-secret-0123456789-0123456789-abcd', 'utf8')), 'hex'), 'test');

insert into auth.users (id) values
  ('aaaaaaaa-2222-0000-0000-000000000001'),
  ('bbbbbbbb-2222-0000-0000-000000000002');
update public.profiles set role = 'moderador' where id = 'bbbbbbbb-2222-0000-0000-000000000002';

insert into public.artists (id, name, status) values
  ('a0000000-2222-0000-0000-000000000001', 'Babasónicos', 'verified');
insert into public.venues (id, name, city, status) values
  ('c0000000-2222-0000-0000-000000000001', 'Arena Central', 'Buenos Aires', 'verified');
insert into public.events (id, name, date, venue_id, status, ticket_url) values
  ('e0000000-2222-0000-0000-000000000001', 'Babasónicos en vivo',
   (((current_date + 40) + time '21:00') at time zone 'America/Argentina/Buenos_Aires'),
   'c0000000-2222-0000-0000-000000000001', 'verified', 'https://example.com/original');
insert into public.lineups (event_id, artist_id, is_headliner) values
  ('e0000000-2222-0000-0000-000000000001', 'a0000000-2222-0000-0000-000000000001', true);

create function pg_temp.login(uid text) returns text language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal1')::text, true)
$$;

set local role anon;

select throws_ok(
  $$select public.ingest_discovered_events('wrong-secret-wrong-secret-wrong-secret-0000', '[]'::jsonb)$$,
  '42501', null, 'a wrong secret is rejected');
select throws_ok(
  $$select public.ingest_discovered_events('short', '[]'::jsonb)$$,
  '42501', null, 'a short secret is rejected');
select throws_ok(
  $$select public.ingest_discovered_events(null, '[]'::jsonb)$$,
  '42501', null, 'a null secret is rejected');
select throws_ok(
  $$select * from public.discovery_ingest_keys$$,
  '42501', null, 'anon cannot read the key table');

select is(
  public.ingest_discovered_events('test-secret-0123456789-0123456789-abcd', jsonb_build_array(
    jsonb_build_object('artist', 'Los Piojos', 'venue', 'Estadio Único', 'city', 'La Plata',
      'starts_at', (((current_date + 60) + time '15:00') at time zone 'America/Argentina/Buenos_Aires')::text, 'ticket_url', 'https://tickets.example/piojos',
      'source', 'fuente-a.example', 'source_url', 'https://tickets.example/piojos')
  )),
  '{"inserted":1,"duplicates":0,"matched":0,"invalid":0,"artists_created":0}'::jsonb,
  'a valid event is inserted without creating its unknown artist');

select is(
  public.ingest_discovered_events('test-secret-0123456789-0123456789-abcd', jsonb_build_array(
    jsonb_build_object('artist', 'LOS PIOJOS', 'venue', 'estadio unico', 'city', 'La Plata',
      'starts_at', (((current_date + 60) + time '16:00') at time zone 'America/Argentina/Buenos_Aires')::text,
      'source', 'Otro', 'source_url', 'https://other.example/piojos-2'),
    jsonb_build_object('artist', 'Otro', 'starts_at', (now() + interval '61 days')::text,
      'source', 'fuente-a.example', 'source_url', 'https://tickets.example/piojos')
  )),
  '{"inserted":0,"duplicates":2,"matched":0,"invalid":0,"artists_created":0}'::jsonb,
  'the same (artist, venue, day) and the same URL are duplicates');

select is(
  public.ingest_discovered_events('test-secret-0123456789-0123456789-abcd', jsonb_build_array(
    jsonb_build_object('artist', '', 'starts_at', (now() + interval '5 days')::text, 'source', 'x', 'source_url', 'https://x.example/1'),
    jsonb_build_object('artist', 'A', 'starts_at', 'not a date', 'source', 'x', 'source_url', 'https://x.example/2'),
    jsonb_build_object('artist', 'A', 'starts_at', (now() + interval '5 days')::text, 'source', 'x', 'source_url', 'javascript:alert(1)'),
    jsonb_build_object('artist', 'A', 'starts_at', (now() - interval '30 days')::text, 'source', 'x', 'source_url', 'https://x.example/4'),
    jsonb_build_object('artist', 'A', 'starts_at', (now() + interval '5 days')::text, 'source', 'x', 'source_url', 'https://x.example/5', 'ticket_url', 'ftp://bad'),
    '"not an object"'::jsonb
  )),
  '{"inserted":0,"duplicates":0,"matched":0,"invalid":6,"artists_created":0}'::jsonb,
  'bad items are counted as invalid and inserted nowhere');

select throws_ok(
  $$select public.ingest_discovered_events('test-secret-0123456789-0123456789-abcd', '{"a":1}'::jsonb)$$,
  '22023', null, 'a non-array payload is rejected');

select is(
  public.ingest_discovered_events('test-secret-0123456789-0123456789-abcd', jsonb_build_array(
    jsonb_build_object('artist', 'Babasonicos', 'venue', 'ARENA CENTRAL', 'city', 'Buenos Aires',
      'starts_at', (((current_date + 40) + time '20:00') at time zone 'America/Argentina/Buenos_Aires')::text,
      'ticket_url', 'https://tickets.example/baba', 'source', 'Arena Central', 'source_url', 'https://tickets.example/baba')
  )),
  '{"inserted":0,"duplicates":0,"matched":1,"invalid":0,"artists_created":0}'::jsonb,
  'a show already in the catalogue is linked, not duplicated');

reset role;

select is(
  (select count(*)::int from public.artists where public.discovery_key(name) = 'babasonicos'),
  1, 'the catalogue artist was matched by normalised name, not recreated');
select is(
  (select ticket_url from public.events where id = 'e0000000-2222-0000-0000-000000000001'),
  'https://example.com/original', 'the verified event was never overwritten');
select is(
  (select count(*)::int from public.artists where name = 'Los Piojos'),
  0, 'an unknown artist is not created before moderation');
select is(
  (select count(*)::int from public.events), 1, 'ingestion created no event');

-- Reading: anon sees pending and matched/approved rows (for source attribution).
set local role anon;
select is((select count(*)::int from public.discovered_events), 2, 'anon sees pending and matched rows');
reset role;

-- Moderation
set local role authenticated;
select pg_temp.login('aaaaaaaa-2222-0000-0000-000000000001');
select throws_ok(
  $$select public.review_discovered_event((select id from public.discovered_events where status = 'pending'), true)$$,
  '42501', null, 'a regular user cannot approve');

select pg_temp.login('bbbbbbbb-2222-0000-0000-000000000002');
select isnt(
  public.review_discovered_event((select id from public.discovered_events where status = 'pending'), true),
  null, 'a moderator approves and gets the new event id');
reset role;
select is((select count(*)::int from public.events where status = 'verified'), 2, 'approval created one verified event');
