-- PostGIS came in with the initial remote schema but nothing uses it: no
-- geometry/geography columns and no dependent objects. Its reference table
-- public.spatial_ref_sys is owned by supabase_admin, so its API grants cannot be
-- revoked and the security advisor keeps flagging it (rls_disabled_in_public).
-- Dropping the unused extension removes the table and the warning.
drop extension if exists postgis;
