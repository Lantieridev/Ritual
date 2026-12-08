-- Demo catalog rows are invisible to everyone except the demo session.
begin;
select plan(20);

insert into public.venues (id, name, status, is_demo) values
  ('00000000-0000-4000-8000-0000000000d1', 'Sede de muestra', 'verified', true),
  ('00000000-0000-4000-8000-0000000000d2', 'Sede real', 'verified', false);
insert into public.artists (id, name, status, is_demo) values
  ('00000000-0000-4000-8000-0000000000e1', 'Banda de muestra', 'verified', true),
  ('00000000-0000-4000-8000-0000000000e2', 'Banda real', 'verified', false);
insert into public.events (id, name, date, status, is_demo) values
  ('00000000-0000-4000-8000-0000000000f1', 'Show de muestra', now() + interval '10 days', 'verified', true),
  ('00000000-0000-4000-8000-0000000000f2', 'Show real', now() + interval '10 days', 'verified', false);
insert into public.festivals (id, name, start_date, is_demo) values
  ('00000000-0000-4000-8000-0000000000c1', 'Festival de muestra', current_date + 30, true),
  ('00000000-0000-4000-8000-0000000000c2', 'Festival real', current_date + 30, false);

-- 1. anon: real rows yes, demo rows never
set local role anon;
select is(public.is_demo_session(), false, 'anon is not a demo session');
select is((select count(*)::int from public.venues where id = '00000000-0000-4000-8000-0000000000d1'), 0, 'anon cannot see demo venues');
select is((select count(*)::int from public.venues where id = '00000000-0000-4000-8000-0000000000d2'), 1, 'anon sees real venues');
select is((select count(*)::int from public.artists where id = '00000000-0000-4000-8000-0000000000e1'), 0, 'anon cannot see demo artists');
select is((select count(*)::int from public.artists where id = '00000000-0000-4000-8000-0000000000e2'), 1, 'anon sees real artists');
select is((select count(*)::int from public.events where id = '00000000-0000-4000-8000-0000000000f1'), 0, 'anon cannot see demo events');
select is((select count(*)::int from public.events where id = '00000000-0000-4000-8000-0000000000f2'), 1, 'anon sees real events');
select is((select count(*)::int from public.festivals where id = '00000000-0000-4000-8000-0000000000c1'), 0, 'anon cannot see demo festivals');
select is((select count(*)::int from public.festivals where id = '00000000-0000-4000-8000-0000000000c2'), 1, 'anon sees real festivals');
reset role;

-- 2. a normal signed-in user
set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000000a1","app_metadata":{}}', true);
select is(public.is_demo_session(), false, 'a normal session is not a demo session');
select is((select count(*)::int from public.events where id = '00000000-0000-4000-8000-0000000000f1'), 0, 'a normal user cannot see demo events');
select is((select count(*)::int from public.events where id = '00000000-0000-4000-8000-0000000000f2'), 1, 'a normal user sees real events');
select is((select count(*)::int from public.artists where id = '00000000-0000-4000-8000-0000000000e1'), 0, 'a normal user cannot see demo artists');
select is((select count(*)::int from public.festivals where id = '00000000-0000-4000-8000-0000000000c1'), 0, 'a normal user cannot see demo festivals');

-- 3. the demo session sees demo and real rows
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000000a2","app_metadata":{"is_demo":true}}', true);
select is(public.is_demo_session(), true, 'the demo session is recognised from app_metadata');
select is((select count(*)::int from public.venues where id = '00000000-0000-4000-8000-0000000000d1'), 1, 'the demo user sees demo venues');
select is((select count(*)::int from public.artists where id = '00000000-0000-4000-8000-0000000000e1'), 1, 'the demo user sees demo artists');
select is((select count(*)::int from public.events where id = '00000000-0000-4000-8000-0000000000f1'), 1, 'the demo user sees demo events');
select is((select count(*)::int from public.festivals where id = '00000000-0000-4000-8000-0000000000c1'), 1, 'the demo user sees demo festivals');
reset role;

select is(
  (select count(*)::int from information_schema.columns
    where table_schema = 'public' and column_name = 'is_demo'
      and table_name in ('artists', 'venues', 'events', 'festivals')),
  4,
  'the four catalog tables carry is_demo'
);

select * from finish();
rollback;
