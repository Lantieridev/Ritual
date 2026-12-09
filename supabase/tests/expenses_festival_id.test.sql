begin;
select plan(3);

select has_column('public', 'expenses', 'festival_id', 'expenses.festival_id exists');

select has_index('public', 'expenses', 'idx_expenses_festival_id', 'festival_id is indexed');

select is(
  (select count(*)::int from pg_constraint
    where conrelid = 'public.expenses'::regclass and conname = 'expenses_event_or_festival_check'),
  1,
  'an expense cannot hang from both an event and a festival'
);

select * from finish();
rollback;
