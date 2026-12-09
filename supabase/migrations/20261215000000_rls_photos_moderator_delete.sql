-- Allow moderators and admins to delete any event photo and its storage object.
drop policy if exists "event_photos_delete_moderator" on public.event_photos;
create policy "event_photos_delete_moderator"
  on public.event_photos
  for delete
  to authenticated
  using (public.is_moderator_or_admin());

drop policy if exists "event_photos_storage_delete_moderator" on storage.objects;
create policy "event_photos_storage_delete_moderator"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'event-photos'
    and public.is_moderator_or_admin()
  );
