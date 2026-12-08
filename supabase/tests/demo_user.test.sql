-- Demo catalog rows are invisible to everyone except the demo session.
begin;
select plan(6);

insert into public.venues (id, name, status, is_demo) values
  ('00000000-0000-4000-8000-0000000000d1', 'Sede de muestra', 'verified', true),
  ('00000000-0000-4000-8000-0000000000d2', 'Sede real', 'verified', false);

set local role authenticated;

select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000000a1","app_metadata":{}}', true);
select is(public.is_demo_session(), false, 'a normal session is not a demo session');
select is(
  (select count(*)::int from public.venues where id = '00000000-0000-4000-8000-0000000000d1'),
  0,
  'a normal user cannot see demo venues'
);
select is(
  (select count(*)::int from public.venues where id = '00000000-0000-4000-8000-0000000000d2'),
  1,
  'a normal user still sees real venues'
);

select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000000a2","app_metadata":{"is_demo":true}}', true);
select is(public.is_demo_session(), true, 'the demo session is recognised from app_metadata');
select is(
  (select count(*)::int from public.venues where id = '00000000-0000-4000-8000-0000000000d1'),
  1,
  'the demo user sees demo venues'
);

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
