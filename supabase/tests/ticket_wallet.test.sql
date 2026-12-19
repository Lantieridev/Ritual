begin;
select plan(4);

select has_table('public', 'attendance_tickets', 'attendance_tickets table exists');

select ok(
  (select relrowsecurity from pg_class where oid = 'public.attendance_tickets'::regclass),
  'RLS is enabled on attendance_tickets'
);

select is(
  (select public from storage.buckets where id = 'tickets'),
  false,
  'tickets storage bucket is private'
);

select policies_are(
  'public',
  'attendance_tickets',
  array[
    'attendance_tickets_select_own',
    'attendance_tickets_insert_own',
    'attendance_tickets_update_own',
    'attendance_tickets_delete_own',
    'Require second factor'
  ],
  'attendance_tickets has owner-only RLS policies'
);

select * from finish();
rollback;
