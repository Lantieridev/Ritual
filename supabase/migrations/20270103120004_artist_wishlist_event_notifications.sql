-- Wishlist is the existing artist-follow relationship. Notify its owners when
-- a verified upcoming event becomes public and its artist relationship exists.
alter type public.notification_type add value if not exists 'artist_event_announced';

create or replace function public.notify_wishlist_followers_of_artist_event(
  p_event_id uuid,
  p_artist_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (
    user_id, type, title, body, payload, dedupe_key, in_app, email_status
  )
  select
    w.user_id,
    'artist_event_announced'::public.notification_type,
    'Nuevo show de un artista que seguís',
    coalesce(nullif(e.name, ''), a.name) || ' anunció una fecha próxima.',
    jsonb_build_object('eventId', e.id, 'artistId', a.id),
    'artist_event:' || e.id::text,
    true,
    'skipped'::public.notification_email_status
  from public.events e
  join public.lineups l on l.event_id = e.id and l.artist_id = p_artist_id
  join public.artists a on a.id = p_artist_id and a.status = 'verified'
  join public.wishlist w on w.artist_id = a.id
  left join public.notification_preferences pref
    on pref.user_id = w.user_id and pref.type = 'artist_event_announced'::public.notification_type
  where e.id = p_event_id
    and e.status = 'verified'
    and e.date > now()
    and (e.created_by is null or e.created_by <> w.user_id)
    and coalesce(pref.in_app, true)
  on conflict (user_id, dedupe_key) where dedupe_key is not null do nothing;
end;
$$;

create or replace function public.notify_wishlist_followers_after_event_publication()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  lineup record;
begin
  if new.status = 'verified' and (
    tg_op = 'INSERT' or (tg_op = 'UPDATE' and old.status is distinct from 'verified')
  ) then
    for lineup in select l.artist_id from public.lineups l where l.event_id = new.id loop
      perform public.notify_wishlist_followers_of_artist_event(new.id, lineup.artist_id);
    end loop;
  end if;
  return new;
end;
$$;

create or replace function public.notify_wishlist_followers_after_lineup_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.notify_wishlist_followers_of_artist_event(new.event_id, new.artist_id);
  return new;
end;
$$;

-- Moderation can verify an artist after one of its shows was already published.
create or replace function public.notify_wishlist_followers_after_artist_verification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  lineup record;
begin
  if new.status = 'verified' and old.status is distinct from 'verified' then
    for lineup in
      select l.event_id from public.lineups l
      join public.events e on e.id = l.event_id
      where l.artist_id = new.id and e.status = 'verified' and e.date > now()
    loop
      perform public.notify_wishlist_followers_of_artist_event(lineup.event_id, new.id);
    end loop;
  end if;
  return new;
end;
$$;

revoke all on function public.notify_wishlist_followers_of_artist_event(uuid, uuid) from public, anon, authenticated;
revoke all on function public.notify_wishlist_followers_after_event_publication() from public, anon, authenticated;
revoke all on function public.notify_wishlist_followers_after_lineup_change() from public, anon, authenticated;
revoke all on function public.notify_wishlist_followers_after_artist_verification() from public, anon, authenticated;

create trigger notify_wishlist_followers_after_event_publication
  after insert or update of status on public.events
  for each row execute function public.notify_wishlist_followers_after_event_publication();

create trigger notify_wishlist_followers_after_lineup_insert
  after insert or update of artist_id on public.lineups
  for each row execute function public.notify_wishlist_followers_after_lineup_change();

create trigger notify_wishlist_followers_after_artist_verification
  after update of status on public.artists
  for each row execute function public.notify_wishlist_followers_after_artist_verification();
