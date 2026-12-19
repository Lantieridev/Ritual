-- Artist official sources (website, Linktree) for scheduled show discovery (issue #268).

create table public.artist_official_sources (
  id uuid primary key default gen_random_uuid(),
  artist_id uuid not null references public.artists(id) on delete cascade,
  source_type text not null check (source_type in ('website', 'linktree')),
  url text not null check (url ~* '^https?://' and char_length(url) <= 500),
  last_checked_at timestamptz,
  last_status text,
  etag text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (artist_id, url)
);

create index artist_official_sources_artist_idx
  on public.artist_official_sources (artist_id);

create index artist_official_sources_checked_idx
  on public.artist_official_sources (last_checked_at asc nulls first);

alter table public.artist_official_sources enable row level security;

create policy "Read artist official sources"
  on public.artist_official_sources for select to anon, authenticated
  using (true);

create policy "Moderators manage artist official sources"
  on public.artist_official_sources for all to authenticated
  using ((select public.is_moderator()))
  with check ((select public.is_moderator()));

create policy "Require second factor to manage artist official sources"
  on public.artist_official_sources as restrictive for all to authenticated
  using ((select public.mfa_satisfied()))
  with check ((select public.mfa_satisfied()));

-- Allow reading discovered_events that are already matched/approved so the event page
-- can display the discovery source attribution.
create policy "Read matched discovered event sources"
  on public.discovered_events for select to anon, authenticated
  using (status in ('approved', 'matched') and matched_event_id is not null);
