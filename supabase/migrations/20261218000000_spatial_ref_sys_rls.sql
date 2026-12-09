-- Remove PostgREST exposure from PostGIS spatial_ref_sys (#74) without
-- requiring table ownership (which belongs to supabase_admin in Supabase).
revoke all on table public.spatial_ref_sys from anon, authenticated;
