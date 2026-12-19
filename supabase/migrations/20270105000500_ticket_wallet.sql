-- Wallet-style private ticket QR/pass per attendance (issue #383).
-- Stores ticket file metadata, optional decoded QR/barcode payload, and seat/gate details.
-- Files live in the private `tickets` bucket under `{user_id}/{event_id}/...` with owner-only RLS.

create table if not exists public.attendance_tickets (
  id uuid primary key default gen_random_uuid(),
  attendance_id uuid not null unique references public.attendance(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  storage_path text,
  mime_type text,
  qr_payload text,
  seat_details text,
  ticketing_provider text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_attendance_tickets_user_event
  on public.attendance_tickets (user_id, event_id);

alter table public.attendance_tickets enable row level security;

drop policy if exists "attendance_tickets_select_own" on public.attendance_tickets;
create policy "attendance_tickets_select_own"
  on public.attendance_tickets for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "attendance_tickets_insert_own" on public.attendance_tickets;
create policy "attendance_tickets_insert_own"
  on public.attendance_tickets for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "attendance_tickets_update_own" on public.attendance_tickets;
create policy "attendance_tickets_update_own"
  on public.attendance_tickets for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "attendance_tickets_delete_own" on public.attendance_tickets;
create policy "attendance_tickets_delete_own"
  on public.attendance_tickets for delete
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Require second factor" on public.attendance_tickets;
create policy "Require second factor"
  on public.attendance_tickets
  as restrictive
  for all
  to authenticated
  using ((select public.mfa_satisfied()))
  with check ((select public.mfa_satisfied()));

-- Private storage bucket for ticket QR/barcode images and PDFs (never public).
insert into storage.buckets (id, name, public)
values ('tickets', 'tickets', false)
on conflict (id) do update set public = false;

drop policy if exists "tickets_bucket_select_own" on storage.objects;
create policy "tickets_bucket_select_own"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'tickets'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "tickets_bucket_insert_own" on storage.objects;
create policy "tickets_bucket_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'tickets'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "tickets_bucket_update_own" on storage.objects;
create policy "tickets_bucket_update_own"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'tickets'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'tickets'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "tickets_bucket_delete_own" on storage.objects;
create policy "tickets_bucket_delete_own"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'tickets'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
