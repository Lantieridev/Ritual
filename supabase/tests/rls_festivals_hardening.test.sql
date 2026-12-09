begin;
select plan(3);

select has_function(
  'public',
  'can_edit_festival',
  array['uuid'],
  'can_edit_festival(uuid) helper exists'
);

select results_eq(
  $$select policyname::text from pg_policies
    where schemaname = 'public' and tablename = 'festivals'
      and permissive = 'RESTRICTIVE'
      and policyname in ('festivals_update_restrictive', 'festivals_delete_restrictive')
    order by policyname$$,
  array['festivals_delete_restrictive', 'festivals_update_restrictive'],
  'festivals has restrictive update and delete policies'
);

select results_eq(
  $$select cmd::text from pg_policies
    where schemaname = 'public' and tablename = 'festival_events'
      and permissive = 'RESTRICTIVE' and policyname like 'festival_events_%_restrictive'
    order by cmd$$,
  array['DELETE', 'INSERT', 'UPDATE'],
  'festival_events write policies are restrictive and never cover SELECT'
);

select * from finish();
rollback;
