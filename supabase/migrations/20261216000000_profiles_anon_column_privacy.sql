-- Restrict anonymous visitors to public profile columns only (exclude role, location, etc.).
revoke select on public.profiles from anon;
grant select (id, username, display_name, avatar_url) on public.profiles to anon;
