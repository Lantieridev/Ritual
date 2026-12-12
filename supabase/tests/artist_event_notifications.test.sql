-- Artist announcement notifications follow the existing wishlist and are private.
begin;
select plan(11);

insert into auth.users (id) values
 ('11111111-aaaa-0000-0000-000000000001'),
 ('22222222-aaaa-0000-0000-000000000002'),
 ('33333333-aaaa-0000-0000-000000000003');
update public.profiles set role = 'moderador' where id = '33333333-aaaa-0000-0000-000000000003';

insert into public.artists (id, name, status) values
 ('aaaaaaaa-aaaa-0000-0000-000000000001', 'Artista seguido', 'verified'),
 ('aaaaaaaa-aaaa-0000-0000-000000000002', 'Segundo artista', 'verified'),
 ('aaaaaaaa-aaaa-0000-0000-000000000003', 'Artista sin verificar', 'unverified');
insert into public.wishlist (user_id, artist_id) values
 ('11111111-aaaa-0000-0000-000000000001', 'aaaaaaaa-aaaa-0000-0000-000000000001'),
 ('11111111-aaaa-0000-0000-000000000001', 'aaaaaaaa-aaaa-0000-0000-000000000002'),
 ('11111111-aaaa-0000-0000-000000000001', 'aaaaaaaa-aaaa-0000-0000-000000000003'),
 ('22222222-aaaa-0000-0000-000000000002', 'aaaaaaaa-aaaa-0000-0000-000000000001');
insert into public.notification_preferences (user_id, type, in_app, email) values
 ('22222222-aaaa-0000-0000-000000000002', 'artist_event_announced', false, true);

-- Approval publishes the event before inserting its lineup; the lineup trigger must fan out.
insert into public.discovered_events (id, artist_name, artist_id, starts_at, event_day, source, source_url, artist_key, venue_key)
values ('dddddddd-aaaa-0000-0000-000000000001', 'Artista seguido', 'aaaaaaaa-aaaa-0000-0000-000000000001', now() + interval '20 days', current_date + 20, 'test', 'https://test.example/approval', 'artista seguido', '');
select set_config('request.jwt.claims', '{"sub":"33333333-aaaa-0000-0000-000000000003","role":"authenticated","aal":"aal2"}', true);
set local role authenticated;
select lives_ok($$select public.review_discovered_event('dddddddd-aaaa-0000-0000-000000000001', true)$$, 'moderator approval succeeds');
reset role;
select is((select count(*)::int from public.notifications where user_id = '11111111-aaaa-0000-0000-000000000001' and type = 'artist_event_announced'), 1, 'approval creates one notice for the follower');
select is((select payload->>'eventId' from public.notifications where user_id = '11111111-aaaa-0000-0000-000000000001' and type = 'artist_event_announced'), (select matched_event_id::text from public.discovered_events where id = 'dddddddd-aaaa-0000-0000-000000000001'), 'payload contains the eventId used by notification links');
update public.events set name = name || ' editado' where id = (select matched_event_id from public.discovered_events where id = 'dddddddd-aaaa-0000-0000-000000000001');
select is((select count(*)::int from public.notifications where user_id = '11111111-aaaa-0000-0000-000000000001' and type = 'artist_event_announced'), 1, 'editing a published show creates no duplicate');
select is((select count(*)::int from public.notifications where user_id = '22222222-aaaa-0000-0000-000000000002' and type = 'artist_event_announced'), 0, 'in_app=false preference suppresses the notice');
select is((select count(*)::int from public.notifications where user_id = '33333333-aaaa-0000-0000-000000000003' and type = 'artist_event_announced'), 0, 'a user who does not follow the artist gets no notice');

-- A second followed artist on the same event still yields one per user/event.
insert into public.lineups (event_id, artist_id, is_headliner)
select matched_event_id, 'aaaaaaaa-aaaa-0000-0000-000000000002', false from public.discovered_events where id = 'dddddddd-aaaa-0000-0000-000000000001';
select is((select count(*)::int from public.notifications where user_id = '11111111-aaaa-0000-0000-000000000001' and type = 'artist_event_announced'), 1, 'two followed artists on one event produce one notice');

insert into public.events (id, name, date, status, created_by) values
 ('eeeeeeee-aaaa-0000-0000-000000000001', 'Show pasado', now() - interval '1 day', 'verified', '11111111-aaaa-0000-0000-000000000001'),
 ('eeeeeeee-aaaa-0000-0000-000000000002', 'Show sin verificar', now() + interval '5 days', 'unverified', null);
insert into public.lineups (event_id, artist_id, is_headliner) values
 ('eeeeeeee-aaaa-0000-0000-000000000001', 'aaaaaaaa-aaaa-0000-0000-000000000001', true),
 ('eeeeeeee-aaaa-0000-0000-000000000002', 'aaaaaaaa-aaaa-0000-0000-000000000001', true),
 ('eeeeeeee-aaaa-0000-0000-000000000001', 'aaaaaaaa-aaaa-0000-0000-000000000003', false);
select is((select count(*)::int from public.notifications where user_id = '11111111-aaaa-0000-0000-000000000001' and type = 'artist_event_announced'), 1, 'past and unverified events create no notice');

insert into public.events (id, name, date, status, created_by) values
 ('eeeeeeee-aaaa-0000-0000-000000000003', 'Show propio', now() + interval '8 days', 'verified', '11111111-aaaa-0000-0000-000000000001');
-- The insert trigger replaces created_by with the session user, so set the author before the lineup arrives.
update public.events set created_by = '11111111-aaaa-0000-0000-000000000001' where id = 'eeeeeeee-aaaa-0000-0000-000000000003';
insert into public.lineups (event_id, artist_id, is_headliner) values
 ('eeeeeeee-aaaa-0000-0000-000000000003', 'aaaaaaaa-aaaa-0000-0000-000000000001', true);
select is((select count(*)::int from public.notifications where user_id = '11111111-aaaa-0000-0000-000000000001' and type = 'artist_event_announced'), 1, 'event creator is not notified about their own event');

insert into public.events (id, name, date, status) values
 ('eeeeeeee-aaaa-0000-0000-000000000004', 'Show de artista aún no verificado', now() + interval '9 days', 'verified');
insert into public.lineups (event_id, artist_id, is_headliner) values
 ('eeeeeeee-aaaa-0000-0000-000000000004', 'aaaaaaaa-aaaa-0000-0000-000000000003', true);
update public.artists set status = 'verified' where id = 'aaaaaaaa-aaaa-0000-0000-000000000003';
select is((select count(*)::int from public.notifications where user_id = '11111111-aaaa-0000-0000-000000000001' and type = 'artist_event_announced'), 2, 'artist verification after event publication sends the pending follower notice');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-aaaa-0000-0000-000000000002","role":"authenticated","aal":"aal1"}', true);
select is((select count(*)::int from public.notifications where user_id = '11111111-aaaa-0000-0000-000000000001'), 0, 'another user cannot read the follower notification');
reset role;

select * from finish();
rollback;
