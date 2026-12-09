-- Public profile RPC (#5): SECURITY DEFINER function returning only safe columns
-- when is_public = true, plus follower/following/attended-shows counts.

create or replace function public.get_public_profile(target_username text)
returns table (
  id uuid,
  username text,
  avatar_url text,
  bio text,
  location text,
  followers_count bigint,
  following_count bigint,
  attended_shows_count bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    p.id,
    p.username,
    p.avatar_url,
    p.bio,
    p.location,
    (select count(*) from public.user_follows f where f.following_id = p.id) as followers_count,
    (select count(*) from public.user_follows f where f.follower_id = p.id) as following_count,
    (select count(*) from public.attendance a where a.user_id = p.id and a.status = 'went') as attended_shows_count
  from public.profiles p
  where lower(p.username) = lower(trim(target_username))
    and p.is_public = true
  limit 1;
$$;

revoke all on function public.get_public_profile(text) from public;
grant execute on function public.get_public_profile(text) to anon, authenticated;
