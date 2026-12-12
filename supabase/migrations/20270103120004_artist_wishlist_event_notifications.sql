-- Notify wishlist followers when a verified upcoming event becomes public.
-- Wishlist is the existing artist-follow relationship; no duplicate table is needed.
alter type public.notification_type add value if not exists 'artist_event_announced';

create or replace function public.notify_wishlist_followers_of_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status <> 'verified' or new.date <= now() then
    return new;
  end if;

  insert into public.notifications (
    user_id, type, title, body, payload, dedupe_key, in_app, email_status
  )
  select distinct
    w.user_id,
    'artist_event_announced'::public.notification_type,
    'Nuevo show de un artista que seguís',
    coalesce(nullif(new.name, ''), a.name) || ' anunció una fecha próxima.',
    jsonb_build_object('event_id', new.id, 'artist_id', a.id),
    'artist_event:' || new.id::text,
    true,
    'skipped'::public.notification_email_status
  from public.lineups l
  join public.artists a on a.id = l.artist_id and a.status = 'verified'
  join public.wishlist w on w.artist_id = a.id
  where l.event_id = new.id
  on conflict (user_id, dedupe_key) where dedupe_key is not null do nothing;

  return new;
end;
$$;

revoke all on function public.notify_wishlist_followers_of_event() from public, anon, authenticated;

create trigger notify_wishlist_followers_after_event_publication
  after insert or update of status, date, name on public.events
  for each row execute function public.notify_wishlist_followers_of_event();
