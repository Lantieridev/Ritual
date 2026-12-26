-- #439: the private tickets bucket let a password-only (aal1) session of a user
-- with a verified second factor read their ticket QR codes and PDFs. Reads of
-- that bucket now need the second factor, like every other private table.
-- Restrictive, so it narrows tickets_bucket_select_own and leaves the public
-- buckets (event-photos, avatars) readable as before.
drop policy if exists "Require second factor to read tickets" on storage.objects;
create policy "Require second factor to read tickets"
  on storage.objects as restrictive for select
  to authenticated
  using (bucket_id <> 'tickets' or (select public.mfa_satisfied()));
