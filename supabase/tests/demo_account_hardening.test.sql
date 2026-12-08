-- Demo account hardening: catalog write guard, hidden demo children,
-- storage quota and the cron lease. Sessions are simulated by switching role
-- and setting `request.jwt.claims`, as in security_hardening.test.sql.
begin;
select plan(16);

insert into auth.users (id, raw_app_meta_data) values
  ('11111111-1111-1111-1111-111111111111', '{}'),
  ('d0000000-0000-0000-0000-000000000000', '{"is_demo": true}');

-- Seeded as a trusted session (no JWT): the flag is kept as given.
insert into public.artists (id, name, is_demo) values
  ('a0000000-0000-0000-0000-000000000001', 'Real band', false),
  ('a0000000-0000-0000-0000-000000000002', 'Demo band', true);
insert into public.events (id, name, date, is_demo) values
  ('e0000000-0000-0000-0000-000000000001', 'Real show', now(), false),
  ('e0000000-0000-0000-0000-000000000002', 'Demo show', now(), true);
insert into public.festivals (id, name, start_date, is_demo) values
  ('f0000000-0000-0000-0000-000000000002', 'Demo fest', current_date, true);
insert into public.lineups (event_id, artist_id) values
  ('e0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001'),
  ('e0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000002');
insert into public.festival_events (festival_id, event_id) values
  ('f0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000002');

select is(
  (select is_demo from public.artists where id = 'a0000000-0000-0000-0000-000000000002'),
  true,
  'a trusted session (seed) can create demo rows'
);

-- ─── a normal user ─────────────────────────────────────────────────────────
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","app_metadata":{}}', true);

select is(
  (select count(*)::int from public.lineups where event_id = 'e0000000-0000-0000-0000-000000000002'),
  0, 'a normal user cannot see lineups of demo events'
);
select is(
  (select count(*)::int from public.lineups where event_id = 'e0000000-0000-0000-0000-000000000001'),
  1, 'a normal user still sees lineups of real events'
);
select is(
  (select count(*)::int from public.festival_events),
  0, 'a normal user cannot see festival_events of demo festivals'
);
select throws_ok(
  $$insert into public.lineups (event_id, artist_id) values
    ('e0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001')$$,
  '42501', null,
  'a normal user cannot attach a lineup to a guessed demo event id'
);
select lives_ok(
  $$insert into public.artists (id, name, is_demo) values ('a0000000-0000-0000-0000-000000000003', 'Sneaky', true)$$,
  'a normal user may insert an artist'
);

reset role;
select is(
  (select is_demo from public.artists where id = 'a0000000-0000-0000-0000-000000000003'),
  false, 'a normal user cannot create demo-flagged rows (the reset would wipe them)'
);

-- ─── the demo session ──────────────────────────────────────────────────────
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"d0000000-0000-0000-0000-000000000000","role":"authenticated","app_metadata":{"is_demo":true}}', true);

select is(
  (select count(*)::int from public.lineups where event_id = 'e0000000-0000-0000-0000-000000000002'),
  1, 'the demo session sees its demo lineups'
);
select is(
  (select count(*)::int from public.festival_events),
  1, 'the demo session sees its demo festival_events'
);
select lives_ok(
  $$insert into public.artists (id, name) values ('a0000000-0000-0000-0000-000000000004', 'Demo-made')$$,
  'the demo session may insert an artist'
);
-- RLS or the guard trigger stops these; either way the real rows must survive.
do $$
begin
  update public.artists set name = 'hijacked' where id = 'a0000000-0000-0000-0000-000000000001';
exception when insufficient_privilege then null;
end $$;
do $$
begin
  delete from public.events where id = 'e0000000-0000-0000-0000-000000000001';
exception when insufficient_privilege then null;
end $$;

select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('avatars', 'd0000000-0000-0000-0000-000000000000-x.png')$$,
  '42501', null,
  'the demo session cannot upload files'
);

reset role;
select is(
  (select is_demo from public.artists where id = 'a0000000-0000-0000-0000-000000000004'),
  true, 'rows the demo session creates are forced into the demo sandbox'
);
select is(
  (select name from public.artists where id = 'a0000000-0000-0000-0000-000000000001'),
  'Real band', 'the demo session cannot edit a real catalog row'
);
select is(
  (select count(*)::int from public.events where id = 'e0000000-0000-0000-0000-000000000001'),
  1, 'the demo session cannot delete a real catalog row'
);

-- ─── cron lease ────────────────────────────────────────────────────────────
select is(
  public.try_cron_lock('test-job', 60) and not public.try_cron_lock('test-job', 60),
  true, 'the cron lease is single-flight'
);

set local role authenticated;
select throws_ok(
  $$select public.try_cron_lock('test-job', 60)$$,
  '42501', null,
  'users cannot take the cron lease'
);

select * from finish();
rollback;
