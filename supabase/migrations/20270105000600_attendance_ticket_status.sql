-- Track ticket status (to_buy / bought / sold_out) and optional on-sale date
-- on attendance rows (issue #354).

alter table public.attendance
  add column if not exists ticket_status text not null default 'none'
    check (ticket_status in ('none', 'to_buy', 'bought', 'sold_out')),
  add column if not exists on_sale_at timestamptz null;

-- Backfill existing rows where has_ticket is already true.
update public.attendance
set ticket_status = 'bought'
where has_ticket = true
  and ticket_status = 'none';

-- Keep has_ticket and ticket_status consistent across all writers.
create or replace function public.attendance_clear_ticket()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.status = 'missed' then
    new.has_ticket := false;
    new.ticket_status := 'none';
    new.on_sale_at := null;
    return new;
  end if;

  if new.status not in ('going', 'went') then
    new.has_ticket := false;
    if new.ticket_status = 'bought' then
      new.ticket_status := 'none';
    end if;
    return new;
  end if;

  -- For going / went, keep has_ticket and ticket_status in sync.
  if tg_op = 'UPDATE' then
    if new.ticket_status is distinct from old.ticket_status then
      new.has_ticket := (new.ticket_status = 'bought');
    elsif new.has_ticket is distinct from old.has_ticket then
      new.ticket_status := case when new.has_ticket then 'bought' else 'none' end;
    end if;
  else
    if new.ticket_status = 'bought' or new.has_ticket then
      new.has_ticket := true;
      new.ticket_status := 'bought';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.attendance_clear_ticket() from public, anon, authenticated;

drop trigger if exists attendance_clear_ticket on public.attendance;
create trigger attendance_clear_ticket
  before insert or update of status, has_ticket, ticket_status on public.attendance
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
    set has_ticket = true,
        ticket_status = 'bought'
    where user_id = new.user_id
      and event_id = new.event_id
      and status in ('going', 'went')
      and (not has_ticket or ticket_status <> 'bought');
  end if;
  return new;
end;
$$;

revoke all on function public.expense_marks_ticket() from public, anon, authenticated;
