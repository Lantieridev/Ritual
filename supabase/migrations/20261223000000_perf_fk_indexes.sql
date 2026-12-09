-- Indexes for foreign-key lookups whose unique constraints lead with the other column
-- (NOT applied to production). Found by reading the schema, not by EXPLAIN: no database
-- access was available, so re-check with EXPLAIN (ANALYZE, BUFFERS) before applying.
create index if not exists festival_events_event_id_idx on public.festival_events (event_id);
create index if not exists festival_attendance_festival_id_idx on public.festival_attendance (festival_id);
create index if not exists wishlist_artist_id_idx on public.wishlist (artist_id);
