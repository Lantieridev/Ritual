-- Enable read-only RLS on PostGIS spatial_ref_sys (#74) so Supabase security
-- advisor passes while keeping PostGIS spatial reference lookups working.
alter table if exists public.spatial_ref_sys enable row level security;

drop policy if exists "spatial_ref_sys_read_all" on public.spatial_ref_sys;
create policy "spatial_ref_sys_read_all"
  on public.spatial_ref_sys
  for select
  to anon, authenticated
  using (true);
