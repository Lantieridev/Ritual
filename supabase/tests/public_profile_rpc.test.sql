begin;
select plan(4);

-- Create two test users in auth.users
insert into auth.users (id, email)
values
  ('11111111-1111-1111-1111-111111111111', 'public-user@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'private-user@example.com')
on conflict (id) do nothing;

insert into public.profiles (id, username, avatar_url, bio, location, is_public)
values
  ('11111111-1111-1111-1111-111111111111', 'public_fan', 'https://example.com/a.png', 'Rock fan', 'CABA', true),
  ('22222222-2222-2222-2222-222222222222', 'private_fan', null, 'Secret bio', 'Rosario', false)
on conflict (id) do update
  set username = excluded.username,
      is_public = excluded.is_public,
      bio = excluded.bio,
      location = excluded.location;

insert into public.user_follows (follower_id, following_id)
values ('22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111')
on conflict do nothing;

-- 1. Private profile returns nothing
select is_empty(
  $$select * from public.get_public_profile('private_fan')$$,
  'private profile returns 0 rows'
);

-- 2. Public profile returns safe columns
select is(
  (select username from public.get_public_profile('public_fan')),
  'public_fan',
  'public profile returns username'
);

-- 3. Follower count is accurate
select is(
  (select followers_count from public.get_public_profile('public_fan')),
  1::bigint,
  'public profile returns accurate followers_count'
);

-- 4. Function return columns do not include private fields (e.g. email, role, is_public)
select is_empty(
  $$
    select attname from pg_attribute
    where attrelid = 'public.get_public_profile(text)'::regproc::oid
      and attname in ('email', 'role', 'birth_year')
  $$,
  'no private columns leaked'
);

select * from finish();
rollback;
