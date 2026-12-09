-- Ingestion never creates artists; approval does. Bulk approval only publishes shows confirmed by
-- two or more sources whose artist is already verified, and audits each one.
begin;
select plan(17);

insert into public.discovery_ingest_keys (secret_hash, label)
values (encode(sha256(convert_to('test-secret-0123456789-0123456789-abcd', 'utf8')), 'hex'), 'test');

insert into auth.users (id) values
  ('aaaaaaaa-4444-0000-0000-000000000001'),
  ('bbbbbbbb-4444-0000-0000-000000000002');
update public.profiles set role = 'moderador' where id = 'bbbbbbbb-4444-0000-0000-000000000002';

insert into public.artists (id, name, status) values
  ('a0000000-4444-0000-0000-000000000001', 'Banda Conocida', 'verified'),
  ('a0000000-4444-0000-0000-000000000002', 'Banda Dudosa', 'unverified');

create temp table counts as select count(*)::int as artists from public.artists;
grant select on counts to anon, authenticated;

create function pg_temp.login(uid text) returns text language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal1')::text, true)
$$;

create function pg_temp.show(artist text, venue text, days int, source text, slug text) returns jsonb language sql as $$
  select jsonb_build_object('artist', artist, 'venue', venue, 'city', 'Córdoba',
    'starts_at', (((current_date + days) + time '21:00') at time zone 'America/Argentina/Buenos_Aires')::text,
    'source', source, 'source_url', 'https://' || source || '.example/' || slug)
$$;

create function pg_temp.id_of(slug text) returns uuid language sql as $$
  select id from public.discovered_events where source_url = 'https://fuente-a.example/' || slug
$$;

select is(
  public.ingest_discovered_events('test-secret-0123456789-0123456789-abcd', jsonb_build_array(
    pg_temp.show('Banda Nueva', 'Sala Uno', 10, 'fuente-a', 'nueva'),
    pg_temp.show('BANDA CONOCIDA', 'Sala Uno', 11, 'fuente-a', 'conocida'),
    pg_temp.show('Banda Conocida', 'Sala Uno', 11, 'fuente-b', 'conocida'),
    pg_temp.show('Banda Conocida', 'Sala Uno', 12, 'fuente-a', 'una-fuente'),
    pg_temp.show('Banda Dudosa', 'Sala Uno', 13, 'fuente-a', 'dudosa'),
    pg_temp.show('Banda Dudosa', 'Sala Uno', 13, 'fuente-b', 'dudosa'),
    pg_temp.show('Banda Conocida', 'Sala Uno', 14, 'fuente-a', 'doble'),
    pg_temp.show('Banda Conocida', 'Sala Dos', 14, 'fuente-b', 'doble'),
    pg_temp.show('Banda Nueva', 'Sala Uno', 20, 'fuente-a', 'nueva-2')
  )),
  '{"inserted":7,"duplicates":2,"matched":0,"invalid":0,"artists_created":0}'::jsonb,
  'ingestion keeps the return shape and creates no artists');

select is((select count(*)::int from public.artists), (select artists from counts), 'the artists table did not grow');
select results_eq(
  $$select artist_name, artist_id from public.discovered_events where id = pg_temp.id_of('nueva')$$,
  $$values ('Banda Nueva'::text, null::uuid)$$,
  'an unknown artist keeps its scraped name and no artist_id');
select is(
  (select artist_id from public.discovered_events where id = pg_temp.id_of('conocida')),
  'a0000000-4444-0000-0000-000000000001'::uuid, 'an existing artist is still matched by normalised name');

select ok(
  not has_function_privilege('anon', 'public.approve_confirmed_discovered_events(uuid[])', 'execute'),
  'anon cannot bulk approve');

set local role authenticated;
select pg_temp.login('aaaaaaaa-4444-0000-0000-000000000001');
select throws_ok(
  $$select public.approve_confirmed_discovered_events(array[]::uuid[])$$,
  '42501', null, 'a regular user cannot bulk approve');

select pg_temp.login('bbbbbbbb-4444-0000-0000-000000000002');
select throws_ok(
  $$select public.approve_confirmed_discovered_events(array_fill(gen_random_uuid(), array[501]))$$,
  '22023', null, 'a batch is limited to 500');

create temp table bulk as
  select public.approve_confirmed_discovered_events(array(
    select id from public.discovered_events order by event_day, source_url)) as result;
reset role;

select is(
  (select jsonb_array_length(result->'approved') from bulk), 2,
  'only confirmed shows of verified artists are approved, one per artist and day');
select is(
  (select status from public.discovered_events where id = pg_temp.id_of('conocida')),
  'approved', 'the show confirmed by two sources was approved');
select is(
  (select count(*)::int from public.discovered_events
    where id in (pg_temp.id_of('nueva'), pg_temp.id_of('una-fuente'), pg_temp.id_of('dudosa')) and status = 'pending'),
  3, 'new artist, single source and unverified artist stay pending');
select is(
  (select count(*)::int from public.events e join public.lineups l on l.event_id = e.id
    where l.artist_id = 'a0000000-4444-0000-0000-000000000001'),
  2, 'two rows for the same artist and day publish a single event');
select is(
  (select count(*)::int from public.admin_audit_log
    where action = 'approve_discovered_event' and actor_id = 'bbbbbbbb-4444-0000-0000-000000000002'
      and (metadata->>'bulk')::boolean and metadata->>'approved_event_id' is not null),
  2, 'each bulk approval is audited like a single one');

-- Single approval creates the artist.
set local role authenticated;
select lives_ok(
  $$select public.review_discovered_event(pg_temp.id_of('nueva'), true)$$,
  'a moderator approves a show of a new artist');
reset role;
select is(
  (select count(*)::int from public.artists where name = 'Banda Nueva' and status = 'unverified'),
  1, 'approval created the artist');
select is(
  (select count(*)::int from public.lineups l join public.discovered_events d on d.matched_event_id = l.event_id
    join public.artists a on a.id = l.artist_id
    where d.id = pg_temp.id_of('nueva') and a.name = 'Banda Nueva' and d.artist_id = a.id),
  1, 'the new artist is in the lineup and linked to the staging row');

set local role authenticated;
select public.review_discovered_event(pg_temp.id_of('nueva-2'), true);
reset role;
select is(
  (select count(*)::int from public.artists where name = 'Banda Nueva'),
  1, 'a second approval reuses the artist');

set local role authenticated;
select public.review_discovered_event(pg_temp.id_of('dudosa'), false);
reset role;
select is((select count(*)::int from public.artists), (select artists + 1 from counts), 'rejecting creates no artist');

select * from finish();
rollback;
