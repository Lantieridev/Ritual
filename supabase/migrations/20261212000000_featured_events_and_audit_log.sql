-- Slice 1: Admin-curated home hero slider (`featured_events`) + `admin_audit_log`.
-- NOTE: New migration, NOT applied to production yet.

create table if not exists public.featured_events (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  display_order integer not null default 0,
  starts_at timestamptz,
  ends_at timestamptz,
  is_active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint featured_events_event_unique unique (event_id),
  constraint featured_events_window_check check (
    ends_at is null or starts_at is null or ends_at >= starts_at
  )
);

create index if not exists featured_events_active_order_idx
  on public.featured_events (is_active, display_order, created_at);

alter table public.featured_events enable row level security;

create policy featured_events_public_read
  on public.featured_events
  for select
  to anon, authenticated
  using (
    is_active = true
    and (starts_at is null or starts_at <= now())
    and (ends_at is null or ends_at >= now())
  );

create policy "Require second factor on featured_events"
  on public.featured_events
  as restrictive
  for all
  to authenticated
  using (public.mfa_satisfied())
  with check (public.mfa_satisfied());

create policy featured_events_staff_all
  on public.featured_events
  for all
  to authenticated
  using (
    public.get_user_role((select auth.uid())) in ('admin', 'moderador')
    and public.mfa_satisfied()
  )
  with check (
    public.get_user_role((select auth.uid())) in ('admin', 'moderador')
    and public.mfa_satisfied()
  );

create table if not exists public.admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references auth.users(id) on delete cascade,
  action text not null,
  target_type text not null,
  target_id text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists admin_audit_log_created_at_idx
  on public.admin_audit_log (created_at desc);

alter table public.admin_audit_log enable row level security;

create policy "Require second factor on admin_audit_log"
  on public.admin_audit_log
  as restrictive
  for all
  to authenticated
  using (public.mfa_satisfied())
  with check (public.mfa_satisfied());

create policy admin_audit_log_staff_select
  on public.admin_audit_log
  for select
  to authenticated
  using (
    public.get_user_role((select auth.uid())) in ('admin', 'moderador')
    and public.mfa_satisfied()
  );

create policy admin_audit_log_staff_insert
  on public.admin_audit_log
  for insert
  to authenticated
  with check (
    actor_id = (select auth.uid())
    and public.get_user_role((select auth.uid())) in ('admin', 'moderador')
    and public.mfa_satisfied()
  );
