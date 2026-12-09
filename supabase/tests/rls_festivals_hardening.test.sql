begin;
select plan(4);

select has_function(
  'public',
  'can_edit_festival',
  array['uuid'],
  'can_edit_festival(uuid) helper exists'
);

select is(
  (select count(*)::int from pg_policies
    where schemaname = 'public' and tablename = 'festivals'
      and permissive = 'RESTRICTIVE'
      and policyname in ('festivals_update_restrictive', 'festivals_delete_restrictive')),
  2,
  'festivals has restrictive update and delete policies'
);

select is(
  (select count(*)::int from pg_policies
    where schemaname = 'public' and tablename = 'festival_events'
      and permissive = 'RESTRICTIVE' and policyname like 'festival_events_%_restrictive'
      and cmd in ('INSERT', 'UPDATE', 'DELETE')),
  3,
  'festival_events has restrictive insert, update and delete policies'
);

select is(
  (select count(*)::int from pg_policies
    where schemaname = 'public' and tablename = 'festival_events'
      and permissive = 'RESTRICTIVE' and policyname like 'festival_events_%_restrictive'
      and cmd in ('SELECT', 'ALL')),
  0,
  'festival_events restrictive policies never cover SELECT'
);

select * from finish();
rollback;
