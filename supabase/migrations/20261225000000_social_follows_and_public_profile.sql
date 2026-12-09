-- Social layer first slice (#5): opt-in public profile + user_follows

alter table public.profiles
  add column if not exists is_public boolean not null default false;

create table if not exists public.user_follows (
  follower_id uuid not null references auth.users(id) on delete cascade,
  following_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

create index if not exists idx_user_follows_following_id on public.user_follows(following_id);

alter table public.user_follows enable row level security;

create policy "Require second factor on user_follows"
  on public.user_follows as restrictive
  for all
  to authenticated
  using (public.mfa_satisfied())
  with check (public.mfa_satisfied());

create policy "Authenticated users can view follows"
  on public.user_follows for select
  to authenticated
  using (auth.uid() = follower_id or auth.uid() = following_id);

create policy "Users can follow others"
  on public.user_follows for insert
  to authenticated
  with check (auth.uid() = follower_id);

create policy "Users can unfollow others"
  on public.user_follows for delete
  to authenticated
  using (auth.uid() = follower_id);
