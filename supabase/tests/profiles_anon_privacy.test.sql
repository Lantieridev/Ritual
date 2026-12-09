begin;
select plan(2);

select ok(
  has_column_privilege('anon', 'public.profiles', 'username', 'SELECT'),
  'anon can select public username column on profiles'
);

select ok(
  not has_column_privilege('anon', 'public.profiles', 'role', 'SELECT'),
  'anon cannot select role column on profiles'
);

select * from finish();
rollback;
