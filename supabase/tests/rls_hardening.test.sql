-- #168: only moderators edit verified events; creators edit their own unverified
-- ones. #166: a user with a verified second factor needs an aal2 session.
begin;
select plan(24);

-- a = creator, b = another user, m = moderator with MFA, e = user with MFA
insert into auth.users (id) values
  ('aaaaaaaa-0000-0000-0000-000000000001'),
  ('bbbbbbbb-0000-0000-0000-000000000002'),
  ('cccccccc-0000-0000-0000-000000000003'),
  ('eeeeeeee-0000-0000-0000-000000000004');
update public.profiles set role = 'moderador' where id = 'cccccccc-0000-0000-0000-000000000003';
insert into auth.mfa_factors (id, user_id, factor_type, status, created_at, updated_at, secret)
select gen_random_uuid(), u, 'totp', 'verified', now(), now(), 'x'
from unnest(array['cccccccc-0000-0000-0000-000000000003', 'eeeeeeee-0000-0000-0000-000000000004']::uuid[]) u;

insert into public.artists (id, name) values ('a0000000-0000-0000-0000-000000000001', 'RLS Artist');
insert into public.events (id, name, date, status) values
  ('10000000-0000-0000-0000-000000000001', 'Verified', now(), 'verified'),
  ('20000000-0000-0000-0000-000000000002', 'Pending', now(), 'unverified');
-- the insert trigger stamps created_by from the (empty) session, so set it here
update public.events set created_by = 'aaaaaaaa-0000-0000-0000-000000000001'
  where id in ('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002');
insert into public.lineups (event_id, artist_id) values
  ('10000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001');
insert into public.expenses (user_id, amount, category, date)
  values ('eeeeeeee-0000-0000-0000-000000000004', 10, 'Otro', current_date);

create function pg_temp.login(uid text, aal text default 'aal1') returns text language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', aal)::text, true)
$$;
-- rows touched by a statement (RLS filters silently on update/delete)
create function pg_temp.affected(q text) returns int language plpgsql as $$
declare n int; begin execute q; get diagnostics n = row_count; return n; end $$;

set local role authenticated;

-- ─── #168: another user ─────────────────────────────────────────────────────
select pg_temp.login('bbbbbbbb-0000-0000-0000-000000000002');
select is(pg_temp.affected($$update public.events set ticket_url = 'https://evil.example' where id = '10000000-0000-0000-0000-000000000001'$$), 0,
  'a second user cannot rewrite a verified event');
select is(pg_temp.affected($$update public.events set name = 'hijack' where id = '20000000-0000-0000-0000-000000000002'$$), 0,
  'a second user cannot edit someone else''s pending event');
select is(pg_temp.affected($$delete from public.lineups where event_id = '10000000-0000-0000-0000-000000000001'$$), 0,
  'a second user cannot remove a verified lineup');
select throws_ok($$insert into public.lineups (event_id, artist_id) values ('20000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001')$$,
  '42501', null, 'a second user cannot add to someone else''s lineup');

-- ─── #168: creator ──────────────────────────────────────────────────────────
select pg_temp.login('aaaaaaaa-0000-0000-0000-000000000001');
select is(pg_temp.affected($$update public.events set name = 'mine' where id = '20000000-0000-0000-0000-000000000002'$$), 1,
  'the creator edits their pending event');
select lives_ok($$insert into public.lineups (event_id, artist_id) values ('20000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001')$$,
  'the creator edits their pending lineup');
select is(pg_temp.affected($$update public.events set name = 'x' where id = '10000000-0000-0000-0000-000000000001'$$), 0,
  'the creator cannot edit once verified');
select throws_ok($$update public.events set ticket_url = 'javascript:alert(1)' where id = '20000000-0000-0000-0000-000000000002'$$,
  '23514', null, 'ticket_url must be http(s)');

-- ─── #166: enrolled user at aal1 ────────────────────────────────────────────
select pg_temp.login('eeeeeeee-0000-0000-0000-000000000004');
select is((select count(*)::int from public.expenses), 0, 'aal1 reads no private expenses');
select is((select count(*)::int from public.taste_profiles), 0, 'aal1 reads no taste profile');
select is((public.get_expenses_summary('eeeeeeee-0000-0000-0000-000000000004') ->> 'count')::int, 0,
  'aal1 gets nothing through the summary RPC');
select throws_ok($$insert into public.expenses (user_id, amount, category, date) values ('eeeeeeee-0000-0000-0000-000000000004', 1, 'Otro', current_date)$$,
  '42501', null, 'aal1 cannot write private data');
select is(pg_temp.affected($$update public.profiles set bio = 'x' where id = 'eeeeeeee-0000-0000-0000-000000000004'$$), 0,
  'aal1 cannot update the profile');
select throws_ok($$insert into public.venues (name) values ('aal1 venue')$$,
  '42501', null, 'aal1 cannot write the catalog');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('avatars', 'eeeeeeee-0000-0000-0000-000000000004-1.png')$$,
  '42501', null, 'aal1 cannot upload files');

-- ─── #166: moderator at aal1 / aal2 ─────────────────────────────────────────
select pg_temp.login('cccccccc-0000-0000-0000-000000000003');
select is(public.is_moderator(), false, 'an aal1 moderator has no moderator powers');
select throws_ok($$select public.approve_entity('events', '20000000-0000-0000-0000-000000000002')$$,
  'P0001', 'insufficient_privilege', 'an aal1 moderator cannot approve');
select pg_temp.login('cccccccc-0000-0000-0000-000000000003', 'aal2');
select is(pg_temp.affected($$update public.events set name = 'fixed' where id = '10000000-0000-0000-0000-000000000001'$$), 1,
  'an aal2 moderator edits a verified event');
select is(public.can_edit_event('10000000-0000-0000-0000-000000000001'), true, 'can_edit_event: moderator');

select pg_temp.login('eeeeeeee-0000-0000-0000-000000000004', 'aal2');
select is((select count(*)::int from public.expenses), 1, 'aal2 reads its expenses');
select lives_ok($$insert into public.venues (name) values ('aal2 venue')$$, 'aal2 writes the catalog');

-- ─── users without a factor are unaffected ──────────────────────────────────
select pg_temp.login('bbbbbbbb-0000-0000-0000-000000000002');
select lives_ok($$insert into public.wishlist (user_id, artist_id) values ('bbbbbbbb-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001')$$,
  'a user without MFA keeps writing at aal1');
select is(public.can_edit_event('10000000-0000-0000-0000-000000000001'), false, 'can_edit_event: stranger');

reset role;
-- ─── every client-writable table is covered ─────────────────────────────────
select is_empty($$
  select distinct p.tablename::text from pg_policies p
  where p.schemaname = 'public' and p.cmd <> 'SELECT' and p.permissive = 'PERMISSIVE'
    and not exists (
      select 1 from pg_policies g
      where g.schemaname = 'public' and g.tablename = p.tablename and g.policyname like 'Require second factor%'
    )
$$, 'every writable table requires the second factor');

select * from finish();
rollback;
