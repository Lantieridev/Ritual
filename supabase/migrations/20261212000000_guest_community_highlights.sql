-- Anonymous, aggregated community highlights for the guest home page.
-- Exposes only aggregate counts with a minimum-count threshold so no
-- individual user can be identified. Safe for `anon` via SECURITY DEFINER.

CREATE OR REPLACE FUNCTION public.get_guest_community_highlights(min_count integer DEFAULT 3)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  effective_min integer := GREATEST(COALESCE(min_count, 3), 3);
  top_event jsonb;
  top_artists jsonb;
  week_count integer;
BEGIN
  -- Most attended event in the last 30 days (meeting the anonymity threshold)
  SELECT jsonb_build_object(
    'id', e.id,
    'name', e.name,
    'date', e.date,
    'venue_name', v.name,
    'attendee_count', COUNT(DISTINCT a.user_id)
  )
  INTO top_event
  FROM public.attendances a
  JOIN public.events e ON e.id = a.event_id
  LEFT JOIN public.venues v ON v.id = e.venue_id
  WHERE a.status IN ('went', 'going')
    AND e.date >= (NOW() - INTERVAL '30 days')
    AND e.date <= (NOW() + INTERVAL '30 days')
  GROUP BY e.id, e.name, e.date, v.name
  HAVING COUNT(DISTINCT a.user_id) >= effective_min
  ORDER BY COUNT(DISTINCT a.user_id) DESC, e.date DESC
  LIMIT 1;

  -- Most followed artists (meeting the anonymity threshold)
  SELECT COALESCE(jsonb_agg(row_to_json(t)), '[]'::jsonb)
  INTO top_artists
  FROM (
    SELECT
      ar.id,
      ar.name,
      COUNT(DISTINCT w.user_id) AS follower_count
    FROM public.wishlist_artists w
    JOIN public.artists ar ON ar.id = w.artist_id
    GROUP BY ar.id, ar.name
    HAVING COUNT(DISTINCT w.user_id) >= effective_min
    ORDER BY COUNT(DISTINCT w.user_id) DESC, ar.name ASC
    LIMIT 3
  ) t;

  -- Public count of upcoming shows in the next 7 days
  SELECT COUNT(*)::integer
  INTO week_count
  FROM public.events e
  WHERE e.date >= NOW()
    AND e.date <= (NOW() + INTERVAL '7 days');

  RETURN jsonb_build_object(
    'most_attended_event', top_event,
    'most_followed_artists', top_artists,
    'shows_this_week', COALESCE(week_count, 0)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_guest_community_highlights(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_guest_community_highlights(integer) TO anon, authenticated;
