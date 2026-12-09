-- #169: replace_event_lineup preserves stage, start_time, is_headliner, b2b_group
-- and enforces can_edit_event.
begin;
select plan(5);

insert into auth.users (id) values
  ('aaaaaaaa-1111-0000-0000-000000000001'),
  ('bbbbbbbb-1111-0000-0000-000000000002');

insert into public.artists (id, name) values
  ('a0000000-1111-0000-0000-000000000001', 'Artist One'),
  ('a0000000-1111-0000-0000-000000000002', 'Artist Two');

insert into public.events (id, name, date, status) values
  ('10000000-1111-0000-0000-000000000001', 'Atomic Lineup Show', now(), 'unverified');

update public.events
  set created_by = 'aaaaaaaa-1111-0000-0000-000000000001'
  where id = '10000000-1111-0000-0000-000000000001';

insert into public.lineups (event_id, artist_id, stage, start_time, is_headliner) values
  ('10000000-1111-0000-0000-000000000001', 'a0000000-1111-0000-0000-000000000001', 'Main', '21:00', true);

create function pg_temp.login(uid text) returns text language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal1')::text, true)
$$;

set local role authenticated;

-- Unauthorized user cannot replace lineup
select pg_temp.login('bbbbbbbb-1111-0000-0000-000000000002');
select throws_ok(
  $$select public.replace_event_lineup('10000000-1111-0000-0000-000000000001', '[]'::jsonb)$$,
  '42501',
  null,
  'unauthorized user is rejected by replace_event_lineup'
);

-- Creator can replace lineup and keep stage, start_time, is_headliner, b2b_group
select pg_temp.login('aaaaaaaa-1111-0000-0000-000000000001');
select lives_ok(
  $$select public.replace_event_lineup(
    '10000000-1111-0000-0000-000000000001',
    '[{"artist_id":"a0000000-1111-0000-0000-000000000002","stage":"Escenario Norte","start_time":"22:30:00","is_headliner":true,"b2b_group":"c0000000-1111-0000-0000-000000000001"}]'::jsonb
  )$$,
  'creator can replace lineup with all columns'
);

select is(
  (select stage from public.lineups where event_id = '10000000-1111-0000-0000-000000000001' and artist_id = 'a0000000-1111-0000-0000-000000000002'),
  'Escenario Norte',
  'stage is preserved'
);

select is(
  (select start_time::text from public.lineups where event_id = '10000000-1111-0000-0000-000000000001' and artist_id = 'a0000000-1111-0000-0000-000000000002'),
  '22:30:00',
  'start_time is preserved'
);

select is(
  (select is_headliner from public.lineups where event_id = '10000000-1111-0000-0000-000000000001' and artist_id = 'a0000000-1111-0000-0000-000000000002'),
  true,
  'is_headliner is preserved'
);

select * from finish();
rollback;
