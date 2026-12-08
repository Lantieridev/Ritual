-- Cierre de agujeros de seguridad: escalada de rol (#110), alta de filas ya
-- verificadas (#111), subida al bucket event-photos (#113), funciones que
-- respondían sobre cualquier usuario (#99) y pg_graphql (#98).
--
-- Se simula la sesión de PostgREST cambiando de rol y seteando
-- `request.jwt.claims`, igual que en restrict_rpc_function_privileges.test.sql.
begin;
select plan(32);

-- handle_new_user() crea el profile de cada usuario.
insert into auth.users (id) values
  ('11111111-1111-1111-1111-111111111111'),
  ('22222222-2222-2222-2222-222222222222'),
  ('33333333-3333-3333-3333-333333333333'),
  ('44444444-4444-4444-4444-444444444444');

-- Roles sembrados como superusuario (sin sesión de usuario: está permitido).
update public.profiles set role = 'admin' where id = '33333333-3333-3333-3333-333333333333';
update public.profiles set role = 'moderador' where id = '44444444-4444-4444-4444-444444444444';

insert into public.events (id, name, date) values
  ('eeeeeeee-0000-0000-0000-000000000001', 'Show A', now()),
  ('eeeeeeee-0000-0000-0000-000000000002', 'Show B', now());

-- 11 y 22 van al show A; sólo 11 va al show B.
insert into public.attendance (event_id, user_id, status) values
  ('eeeeeeee-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'went'),
  ('eeeeeeee-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'went'),
  ('eeeeeeee-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'went');

-- ─── #98: pg_graphql ────────────────────────────────────────────────────────
select is(
  (select count(*)::int from pg_extension where extname = 'pg_graphql'),
  0,
  'pg_graphql no está instalada'
);

-- ─── #110: un usuario no puede cambiarse el rol ─────────────────────────────
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

select throws_ok(
  $$update public.profiles set role = 'admin' where id = '11111111-1111-1111-1111-111111111111'$$,
  'P0001',
  'insufficient_privilege',
  'un usuario normal no puede ascenderse a admin'
);

select lives_ok(
  $$update public.profiles set bio = 'hola' where id = '11111111-1111-1111-1111-111111111111'$$,
  'un usuario normal sí puede editar el resto de su perfil'
);

select lives_ok(
  $$update public.profiles set role = 'usuario' where id = '11111111-1111-1111-1111-111111111111'$$,
  'reescribir el mismo rol no es un cambio'
);

select throws_ok(
  $$select public.assign_user_role('11111111-1111-1111-1111-111111111111', 'admin')$$,
  'P0001',
  'insufficient_privilege',
  'assign_user_role sigue exigiendo admin'
);

reset role;

-- Un admin sigue pudiendo asignar roles por el RPC.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}', true);

select lives_ok(
  $$select public.assign_user_role('22222222-2222-2222-2222-222222222222', 'moderador')$$,
  'un admin puede asignar roles con assign_user_role'
);
reset role;

select is(
  (select role::text from public.profiles where id = '22222222-2222-2222-2222-222222222222'),
  'moderador',
  'el rol asignado por el admin quedó guardado'
);
update public.profiles set role = 'usuario' where id = '22222222-2222-2222-2222-222222222222';

-- ─── #111: las altas de usuarios normales nacen sin verificar ───────────────
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

insert into public.artists (id, name, status) values ('aaaaaaaa-1111-0000-0000-000000000001', 'Banda Falsa', 'verified');
insert into public.venues (id, name, status) values ('bbbbbbbb-1111-0000-0000-000000000001', 'Sede Falsa', 'verified');
insert into public.events (id, name, date, status) values ('eeeeeeee-1111-0000-0000-000000000001', 'Show Falso', now(), 'verified');

select is((select status::text from public.artists where id = 'aaaaaaaa-1111-0000-0000-000000000001'), 'unverified', 'un artista insertado como verified queda unverified');
select is((select status::text from public.venues where id = 'bbbbbbbb-1111-0000-0000-000000000001'), 'unverified', 'una sede insertada como verified queda unverified');
select is((select status::text from public.events where id = 'eeeeeeee-1111-0000-0000-000000000001'), 'unverified', 'un evento insertado como verified queda unverified');
reset role;

-- Un moderador sí puede dar de alta filas verificadas.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}', true);
insert into public.artists (id, name, status) values ('aaaaaaaa-2222-0000-0000-000000000001', 'Banda Real', 'verified');
select is((select status::text from public.artists where id = 'aaaaaaaa-2222-0000-0000-000000000001'), 'verified', 'un moderador puede insertar un artista ya verificado');
reset role;

-- Sin sesión de usuario (service_role / adapters) también se respeta el status.
select set_config('request.jwt.claims', '', true);
insert into public.venues (id, name, status) values ('bbbbbbbb-2222-0000-0000-000000000001', 'Sede Importada', 'verified');
select is((select status::text from public.venues where id = 'bbbbbbbb-2222-0000-0000-000000000001'), 'verified', 'service_role puede insertar una sede ya verificada');

-- ─── #113: subida a event-photos sólo a eventos a los que asistís ───────────
select is(
  (select file_size_limit from storage.buckets where id = 'event-photos'),
  5242880::bigint,
  'el bucket event-photos limita el tamaño a 5MB'
);
select is(
  (select allowed_mime_types from storage.buckets where id = 'event-photos'),
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
  'el bucket event-photos sólo acepta los formatos que acepta la app'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);

select lives_ok(
  $$insert into storage.objects (bucket_id, name) values ('event-photos', 'eeeeeeee-0000-0000-0000-000000000001/1.jpg')$$,
  'se puede subir una foto a un evento al que se asiste'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('event-photos', 'eeeeeeee-0000-0000-0000-000000000002/2.jpg')$$,
  '42501',
  null,
  'no se puede subir una foto a un evento al que no se asiste'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('event-photos', 'no-es-un-uuid/3.jpg')$$,
  '42501',
  null,
  'un path que no empieza con un id de evento se rechaza'
);
reset role;

-- ─── #99: user_attends_event y get_user_role sólo responden sobre vos ───────
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);

select is(
  public.user_attends_event('eeeeeeee-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222'),
  true,
  'user_attends_event responde sobre uno mismo'
);
select is(
  public.user_attends_event('eeeeeeee-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111'),
  true,
  'user_attends_event responde sobre un co-asistente del mismo show'
);
select is(
  public.user_attends_event('eeeeeeee-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111'),
  false,
  'user_attends_event no revela la asistencia de otro a un show al que no vas'
);
select is(
  public.get_user_role('22222222-2222-2222-2222-222222222222')::text,
  'usuario',
  'get_user_role responde sobre uno mismo'
);
select is(
  public.get_user_role('33333333-3333-3333-3333-333333333333'),
  null,
  'get_user_role no revela el rol de otro usuario'
);
reset role;

select set_config('request.jwt.claims', '', true);
select is(
  public.get_user_role('33333333-3333-3333-3333-333333333333')::text,
  'admin',
  'sin sesión de usuario (service_role) get_user_role sigue respondiendo'
);

-- ─── anon: sin sub en el JWT, auth.uid() es NULL pero NO es una sesión confiable
select set_config('request.jwt.claims', '', true);
select is(public.is_trusted_session(), true, 'sin JWT (trigger de signup, migraciones) la sesión es confiable');
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is(public.is_trusted_session(), false, 'is_trusted_session: anon sin sub no es confiable');
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"11111111-1111-1111-1111-111111111111"}', true);
select is(public.is_trusted_session(), false, 'is_trusted_session: un usuario autenticado no es confiable');
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
select is(public.is_trusted_session(), true, 'is_trusted_session: service_role es confiable');
select set_config('request.jwt.claims', '', true);

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);

select throws_ok(
  $$select public.user_attends_event('eeeeeeee-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222')$$,
  '42501',
  null,
  'anon no puede ejecutar user_attends_event'
);
select throws_ok(
  $$select public.get_user_role('33333333-3333-3333-3333-333333333333')$$,
  '42501',
  null,
  'anon no puede ejecutar get_user_role'
);
select throws_ok(
  $$insert into public.artists (name, status) values ('Banda Anon', 'verified')$$,
  '42501',
  null,
  'anon no puede insertar un artista verificado'
);
select lives_ok(
  $$update public.profiles set role = 'admin' where id = '11111111-1111-1111-1111-111111111111'$$,
  'el UPDATE de anon sobre profiles no falla (RLS lo deja en cero filas)'
);
reset role;
select is(
  (select role::text from public.profiles where id = '11111111-1111-1111-1111-111111111111'),
  'usuario',
  'anon no pudo cambiar ningún rol'
);

select * from finish();
rollback;
