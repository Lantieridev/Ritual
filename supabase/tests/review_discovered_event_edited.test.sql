-- review_discovered_event_edited is moderator-only, applies the corrections and approves.
begin;
select plan(6);

insert into auth.users (id) values
  ('aaaaaaaa-3333-0000-0000-000000000001'),
  ('bbbbbbbb-3333-0000-0000-000000000002');
update public.profiles set role = 'moderador' where id = 'bbbbbbbb-3333-0000-0000-000000000002';

insert into public.discovered_events
  (id, artist_name, venue_name, city, starts_at, event_day, source, source_url, artist_key, venue_key)
values
  ('d0000000-3333-0000-0000-000000000001', 'El Mato Gira', 'Obras', 'Buenos Aires',
   now() + interval '30 days', current_date + 30, 'fuente-a.example', 'https://example.com/edit-1', 'el mato gira', 'obras');

create function pg_temp.login(uid text) returns text language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal1')::text, true)
$$;

select ok(
  not has_function_privilege('anon', 'public.review_discovered_event_edited(uuid, text, text, text, timestamptz)', 'execute'),
  'anon cannot execute it');

set local role authenticated;
select pg_temp.login('aaaaaaaa-3333-0000-0000-000000000001');
select throws_ok(
  $$select public.review_discovered_event_edited('d0000000-3333-0000-0000-000000000001', 'X')$$,
  '42501', null, 'a regular user is rejected');

select pg_temp.login('bbbbbbbb-3333-0000-0000-000000000002');
select throws_ok(
  $$select public.review_discovered_event_edited('d0000000-3333-0000-0000-000000000001', '   ')$$,
  '22023', null, 'a blank artist is rejected');
select lives_ok(
  $$select public.review_discovered_event_edited(
      'd0000000-3333-0000-0000-000000000001', 'Él Mató a un Policía Motorizado', 'Estadio Obras', null, null)$$,
  'a moderator edits and approves');

reset role;
select results_eq(
  $$select artist_name, venue_name, city, status from public.discovered_events
    where id = 'd0000000-3333-0000-0000-000000000001'$$,
  $$values ('Él Mató a un Policía Motorizado'::text, 'Estadio Obras'::text, 'Buenos Aires'::text, 'approved'::text)$$,
  'the staging row keeps the corrections and is approved');
select is(
  (select e.name from public.events e
     join public.discovered_events d on d.matched_event_id = e.id
    where d.id = 'd0000000-3333-0000-0000-000000000001'),
  'Él Mató a un Policía Motorizado', 'the published event uses the corrected name');

select * from finish();
rollback;
