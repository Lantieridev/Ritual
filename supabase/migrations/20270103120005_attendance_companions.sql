-- Issue #356: Optional companions (free text or linked user) per attendance.

create table if not exists public.attendance_companions (
    id uuid primary key default gen_random_uuid(),
    attendance_id uuid not null references public.attendance(id) on delete cascade,
    companion_user_id uuid references public.profiles(id) on delete set null,
    display_name text not null,
    created_at timestamptz not null default now(),
    constraint attendance_companions_display_name_length
        check (char_length(trim(display_name)) between 1 and 80)
);

create index if not exists attendance_companions_attendance_idx
    on public.attendance_companions (attendance_id);

create index if not exists attendance_companions_user_idx
    on public.attendance_companions (companion_user_id)
    where companion_user_id is not null;

create unique index if not exists attendance_companions_unique_user_idx
    on public.attendance_companions (attendance_id, companion_user_id)
    where companion_user_id is not null;

create unique index if not exists attendance_companions_unique_name_idx
    on public.attendance_companions (attendance_id, lower(trim(display_name)))
    where companion_user_id is null;

alter table public.attendance_companions enable row level security;

create policy "Require second factor"
    on public.attendance_companions
    as restrictive
    for all
    to authenticated
    using ((select public.mfa_satisfied()))
    with check ((select public.mfa_satisfied()));

create policy "attendance_companions_select_owner_or_tagged_or_public"
    on public.attendance_companions
    for select
    using (
        companion_user_id = auth.uid()
        or exists (
            select 1
            from public.attendance a
            where a.id = attendance_id
              and a.user_id = auth.uid()
        )
        or exists (
            select 1
            from public.attendance a
            join public.profiles p on p.id = a.user_id
            where a.id = attendance_id
              and p.is_public = true
        )
    );

create policy "attendance_companions_insert_owner"
    on public.attendance_companions
    for insert
    with check (
        exists (
            select 1
            from public.attendance a
            where a.id = attendance_id
              and a.user_id = auth.uid()
        )
    );

create policy "attendance_companions_update_owner"
    on public.attendance_companions
    for update
    using (
        exists (
            select 1
            from public.attendance a
            where a.id = attendance_id
              and a.user_id = auth.uid()
        )
    )
    with check (
        exists (
            select 1
            from public.attendance a
            where a.id = attendance_id
              and a.user_id = auth.uid()
        )
    );

create policy "attendance_companions_delete_owner"
    on public.attendance_companions
    for delete
    using (
        exists (
            select 1
            from public.attendance a
            where a.id = attendance_id
              and a.user_id = auth.uid()
        )
    );
