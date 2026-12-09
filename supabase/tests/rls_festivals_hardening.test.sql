begin;
select plan(2);

select has_function(
  'public',
  'can_edit_festival',
  array['uuid'],
  'can_edit_festival(uuid) helper exists'
);

select policies_are(
  'public',
  'festivals',
  array[
    'festivals_update_restrictive',
    'festivals_delete_restrictive'
  ],
  'festivals has restrictive update and delete policies'
);

select * from finish();
rollback;
