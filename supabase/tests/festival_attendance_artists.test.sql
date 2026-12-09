begin;
select plan(6);

select has_table('public', 'festival_attendance_artists', 'table exists');

select is(
  (select relrowsecurity from pg_class where oid = 'public.festival_attendance_artists'::regclass),
  true,
  'RLS is enabled'
);

select is(
  (select count(*)::int from pg_policies
    where schemaname = 'public' and tablename = 'festival_attendance_artists'
      and roles = '{authenticated}' and cmd = 'ALL' and permissive = 'PERMISSIVE'),
  1,
  'one owner policy for authenticated'
);

select is(
  (select count(*)::int from pg_policies
    where schemaname = 'public' and tablename = 'festival_attendance_artists'
      and 'anon' = any(roles)),
  0,
  'anon has no policy'
);

select has_trigger(
  'public', 'festival_attendance_artists', 'festival_attendance_artists_infer_day',
  'day inference trigger exists'
);

select is(
  (select count(*)::int from pg_policies
    where schemaname = 'public' and tablename = 'festival_attendance_artists'
      and policyname = 'Require second factor' and permissive = 'RESTRICTIVE'),
  1,
  'requires the second factor'
);

select * from finish();
rollback;
