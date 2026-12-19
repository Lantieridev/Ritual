begin;

select plan(4);

select has_table('public', 'attendance_companions', 'attendance_companions table exists');
select ok(
    (select relrowsecurity from pg_class where relname = 'attendance_companions' and relnamespace = 'public'::regnamespace),
    'RLS is enabled on attendance_companions'
);
select has_index('public', 'attendance_companions', 'attendance_companions_unique_user_idx', 'unique user index exists');
select has_index('public', 'attendance_companions', 'attendance_companions_unique_name_idx', 'unique name index exists');

select * from finish();
rollback;
