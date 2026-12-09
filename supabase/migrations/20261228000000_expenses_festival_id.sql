-- Festival-level expenses (#13): e.g. the hotel of a 3-night festival belongs to
-- the whole festival, not to one day. Reuses public.expenses with a festival_id
-- next to event_id; an expense is attached to a day OR to the festival, never both.
-- Not applied to production by CI; the owner applies it by hand.

alter table public.expenses
  add column if not exists festival_id uuid references public.festivals(id) on delete set null;

alter table public.expenses
  add constraint expenses_event_or_festival_check
  check (event_id is null or festival_id is null);

create index if not exists idx_expenses_festival_id on public.expenses (festival_id);
