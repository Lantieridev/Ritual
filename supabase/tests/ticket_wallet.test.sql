begin;
select plan(7);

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

-- #439: a user with a verified second factor needs an aal2 session to read
-- their own ticket files.
insert into auth.users (id) values
  ('eeeeeeee-0000-0000-0000-000000000439'),
  ('ffffffff-0000-0000-0000-000000000439');
insert into auth.mfa_factors (id, user_id, factor_type, status, created_at, updated_at, secret)
values (gen_random_uuid(), 'eeeeeeee-0000-0000-0000-000000000439', 'totp', 'verified', now(), now(), 'x');
insert into storage.objects (bucket_id, name) values
  ('tickets', 'eeeeeeee-0000-0000-0000-000000000439/qr.png'),
  ('tickets', 'ffffffff-0000-0000-0000-000000000439/qr.png');

create function pg_temp.login(uid text, aal text) returns text language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', aal)::text, true)
$$;

set local role authenticated;

select pg_temp.login('eeeeeeee-0000-0000-0000-000000000439', 'aal1');
select is((select count(*)::int from storage.objects where bucket_id = 'tickets'), 0,
  'a password-only session of an MFA user cannot read their ticket files');

select pg_temp.login('eeeeeeee-0000-0000-0000-000000000439', 'aal2');
select is((select count(*)::int from storage.objects where bucket_id = 'tickets'), 1,
  'an aal2 session of an MFA user reads their own ticket files');

select pg_temp.login('ffffffff-0000-0000-0000-000000000439', 'aal1');
select is((select count(*)::int from storage.objects where bucket_id = 'tickets'), 1,
  'a user without MFA still reads their own ticket files');

reset role;

select * from finish();
rollback;
