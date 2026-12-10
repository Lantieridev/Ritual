-- Add optional attribution metadata for artist images (e.g. CC BY 2.0 photos).
alter table public.artists
  add column if not exists image_credit text,
  add column if not exists image_license text,
  add column if not exists image_source_url text;
