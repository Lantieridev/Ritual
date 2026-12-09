BEGIN;
SELECT plan(6);

-- Seed test users
INSERT INTO auth.users (id, email)
VALUES
  ('11111111-1111-1111-1111-111111111111', 'user@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'mod@test.local'),
  ('33333333-3333-3333-3333-333333333333', 'admin@test.local')
ON CONFLICT (id) DO NOTHING;

UPDATE public.profiles SET role = 'usuario' WHERE id = '11111111-1111-1111-1111-111111111111';
UPDATE public.profiles SET role = 'moderador' WHERE id = '22222222-2222-2222-2222-222222222222';
UPDATE public.profiles SET role = 'admin' WHERE id = '33333333-3333-3333-3333-333333333333';

-- Seed test events
INSERT INTO public.events (id, title, date)
VALUES
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Active Featured Show', now() + interval '5 days'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Inactive Featured Show', now() + interval '6 days')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.featured_events (event_id, display_order, is_active)
VALUES
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 1, true),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 2, false)
ON CONFLICT (event_id) DO NOTHING;

-- 1. Anon can read only active featured events
SET LOCAL ROLE anon;
SELECT is(
  (SELECT count(*)::int FROM public.featured_events),
  1,
  'anon sees only active featured_events'
);

-- 2. Regular usuario cannot insert featured_events
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal2"}', true);
SELECT throws_ok(
  $$INSERT INTO public.featured_events (event_id, display_order) VALUES ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 3)$$,
  '42501',
  NULL,
  'usuario cannot insert into featured_events'
);

-- 3. Moderator with aal2 can read all featured_events (including inactive)
SELECT set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated","aal":"aal2"}', true);
SELECT is(
  (SELECT count(*)::int FROM public.featured_events),
  2,
  'moderator with aal2 sees all featured_events'
);

-- 4. Admin with aal2 can insert into admin_audit_log
SELECT set_config('request.jwt.claims', '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated","aal":"aal2"}', true);
SELECT lives_ok(
  $$INSERT INTO public.admin_audit_log (actor_id, action, target_type, target_id) VALUES ('33333333-3333-3333-3333-333333333333', 'feature_event', 'featured_events', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')$$,
  'admin with aal2 can insert into admin_audit_log'
);

-- 5. Usuario cannot read admin_audit_log
SELECT set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal2"}', true);
SELECT is(
  (SELECT count(*)::int FROM public.admin_audit_log),
  0,
  'usuario cannot read admin_audit_log'
);

-- 6. Admin cannot spoof actor_id in admin_audit_log
SELECT set_config('request.jwt.claims', '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated","aal":"aal2"}', true);
SELECT throws_ok(
  $$INSERT INTO public.admin_audit_log (actor_id, action, target_type, target_id) VALUES ('11111111-1111-1111-1111-111111111111', 'spoof', 'featured_events', 'x')$$,
  '42501',
  NULL,
  'admin cannot spoof actor_id in admin_audit_log'
);

SELECT * FROM finish();
ROLLBACK;
