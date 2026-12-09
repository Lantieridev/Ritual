-- Edit a discovered event before approving it, and an optional venue website for quick fact-checking.
-- Additive only (expand step, docs/migrations.md): one nullable column and one new function.

alter table public.venues add column if not exists website text
  check (website is null or (website ~* '^https?://' and char_length(website) <= 500));

-- Applies the moderator's corrections to the staging row, then delegates to review_discovered_event
-- so approval keeps a single implementation. A null argument means "unchanged"; '' clears venue/city.
create or replace function public.review_discovered_event_edited(
  p_id uuid,
  p_artist_name text default null,
  p_venue_name text default null,
  p_city text default null,
  p_starts_at timestamptz default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  d public.discovered_events%rowtype;
  v_artist text; v_venue text; v_city text; v_starts timestamptz;
  v_akey text; v_artist_id uuid;
begin
  if not public.is_moderator() then
    raise exception 'insufficient_privilege' using errcode = '42501';
  end if;
  select * into d from public.discovered_events where id = p_id and status = 'pending' for update;
  if not found then
    raise exception 'discovered event not found or already reviewed' using errcode = 'P0002';
  end if;

  v_artist := coalesce(btrim(p_artist_name), d.artist_name);
  v_venue := case when p_venue_name is null then d.venue_name else nullif(btrim(p_venue_name), '') end;
  v_city := case when p_city is null then d.city else nullif(btrim(p_city), '') end;
  v_starts := coalesce(p_starts_at, d.starts_at);
  v_akey := public.discovery_key(v_artist);

  if v_akey = '' or char_length(v_artist) > 120 or char_length(coalesce(v_venue, '')) > 120
     or char_length(coalesce(v_city, '')) > 80 then
    raise exception 'invalid_edit' using errcode = '22023';
  end if;

  v_artist_id := d.artist_id;
  if v_artist <> d.artist_name then
    select a.id into v_artist_id from public.artists a
      where public.discovery_key(a.name) = v_akey
      order by (a.status = 'verified') desc, a.created_at limit 1;
    if v_artist_id is null then
      insert into public.artists (name, status) values (v_artist, 'unverified') returning id into v_artist_id;
    end if;
  end if;

  update public.discovered_events
    set artist_name = v_artist,
        artist_id = v_artist_id,
        artist_key = v_akey,
        venue_name = v_venue,
        venue_key = public.discovery_key(v_venue),
        city = v_city,
        starts_at = v_starts,
        event_day = (v_starts at time zone 'America/Argentina/Buenos_Aires')::date
    where id = p_id;

  return public.review_discovered_event(p_id, true);
end;
$$;

revoke execute on function public.review_discovered_event_edited(uuid, text, text, text, timestamptz) from public, anon;
grant execute on function public.review_discovered_event_edited(uuid, text, text, text, timestamptz) to authenticated;
