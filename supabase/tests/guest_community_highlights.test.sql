begin;
select plan(6);

select has_function(
  'public',
  'get_guest_community_highlights',
  array['integer'],
  'get_guest_community_highlights(integer) exists'
);

insert into auth.users (id) values
  ('11111111-0000-0000-0000-000000000001'),
  ('11111111-0000-0000-0000-000000000002'),
  ('11111111-0000-0000-0000-000000000003');

insert into public.venues (id, name, city, country) values
  ('22222222-0000-0000-0000-000000000001', 'Estadio Obras', 'CABA', 'Argentina');

insert into public.events (id, name, date, venue_id) values
  ('33333333-0000-0000-0000-000000000001', 'Small Show', NOW() + interval '2 days', '22222222-0000-0000-0000-000000000001'),
  ('33333333-0000-0000-0000-000000000002', 'Popular Show', NOW() + interval '3 days', '22222222-0000-0000-0000-000000000001');

insert into public.artists (id, name) values
  ('44444444-0000-0000-0000-000000000001', 'Niche Artist'),
  ('44444444-0000-0000-0000-000000000002', 'Popular Artist');

-- Below threshold (2 users) for Small Show and Niche Artist
insert into public.attendance (event_id, user_id, status) values
  ('33333333-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', 'went'),
  ('33333333-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000002', 'going');

insert into public.wishlist (user_id, artist_id) values
  ('11111111-0000-0000-0000-000000000001', '44444444-0000-0000-0000-000000000001'),
  ('11111111-0000-0000-0000-000000000002', '44444444-0000-0000-0000-000000000001');

-- Meets threshold (3 users) for Popular Show and Popular Artist
insert into public.attendance (event_id, user_id, status) values
  ('33333333-0000-0000-0000-000000000002', '11111111-0000-0000-0000-000000000001', 'went'),
  ('33333333-0000-0000-0000-000000000002', '11111111-0000-0000-0000-000000000002', 'going'),
  ('33333333-0000-0000-0000-000000000002', '11111111-0000-0000-0000-000000000003', 'went');

insert into public.wishlist (user_id, artist_id) values
  ('11111111-0000-0000-0000-000000000001', '44444444-0000-0000-0000-000000000002'),
  ('11111111-0000-0000-0000-000000000002', '44444444-0000-0000-0000-000000000002'),
  ('11111111-0000-0000-0000-000000000003', '44444444-0000-0000-0000-000000000002');

set local role anon;

select is(
  (public.get_guest_community_highlights()->'most_attended_event'->>'id'),
  '33333333-0000-0000-0000-000000000002',
  'anon sees most_attended_event meeting threshold 3'
);

select is(
  jsonb_array_length(public.get_guest_community_highlights()->'most_followed_artists'),
  1,
  'anon sees only artists meeting threshold 3'
);

select ok(
  (public.get_guest_community_highlights()->>'shows_this_week')::int >= 2,
  'anon sees public shows_this_week count'
);

select is(
  (public.get_guest_community_highlights(5)->>'most_attended_event'),
  null::text,
  'below higher threshold (5) returns null most_attended_event'
);

select is(
  jsonb_array_length(public.get_guest_community_highlights(5)->'most_followed_artists'),
  0,
  'below higher threshold (5) returns empty most_followed_artists'
);

reset role;

select * from finish();
rollback;
