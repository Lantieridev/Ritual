-- Attendance and ticket model (odd/tasks/attendance-system.md, T1).
--
-- Owning a ticket is its own fact, separate from "going": the home hero shows
-- the 3D ticket only when the user has one. Triggers keep it consistent no
-- matter which client writes:
--   * a ticket only makes sense while going or after going: switching to
--     interested/missed clears it;
--   * logging an "Entrada" expense marks the ticket on the user's attendance.

alter table public.attendance
  add column if not exists has_ticket boolean not null default false;

-- Existing rows: a logged ticket expense means the user had a ticket.
update public.attendance a
set has_ticket = true
where a.status in ('going', 'went')
  and exists (
    select 1 from public.expenses e
    where e.user_id = a.user_id
      and e.event_id = a.event_id
      and e.category in ('Entrada', 'Entradas')
  );

create or replace function public.attendance_clear_ticket()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.status not in ('going', 'went') then
    new.has_ticket := false;
  end if;
  return new;
end;
$$;

revoke all on function public.attendance_clear_ticket() from public, anon, authenticated;

drop trigger if exists attendance_clear_ticket on public.attendance;
create trigger attendance_clear_ticket
  before insert or update of status, has_ticket on public.attendance
  for each row execute function public.attendance_clear_ticket();

create or replace function public.expense_marks_ticket()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.category = 'Entrada' and new.event_id is not null then
    update public.attendance
    set has_ticket = true
    where user_id = new.user_id
      and event_id = new.event_id
      and status in ('going', 'went')
      and not has_ticket;
  end if;
  return new;
end;
$$;

revoke all on function public.expense_marks_ticket() from public, anon, authenticated;

drop trigger if exists expense_marks_ticket on public.expenses;
create trigger expense_marks_ticket
  after insert or update of category, event_id on public.expenses
  for each row execute function public.expense_marks_ticket();

-- "No fui" is a plain state: the reasons column was never written.
alter table public.attendance drop column if exists missed_reasons;

-- How a festival sells tickets: one pass for every day, tickets per day, or both.
alter table public.festivals
  add column if not exists ticket_mode text not null default 'day'
  check (ticket_mode in ('pass', 'day', 'both'));

-- A festival pass covers every day of the festival.
alter table public.festival_attendance
  add column if not exists has_pass boolean not null default false;

-- Demo expenses used category names the app does not know.
update public.expenses set category = 'Entrada' where category = 'Entradas';
update public.expenses set category = 'Comida y bebida' where category = 'Comida';
