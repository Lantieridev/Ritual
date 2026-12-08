-- Security hardening: closes the open RLS / privilege holes found in an
-- independent audit of the cumulative migrations (issues #110, #111, #113,
-- #99, #98).


-- ─── Helper: trusted session without an end user ────────────────────────────
-- auth.uid() is NULL both for service_role / no-JWT sessions (signup trigger,
-- migrations, seeds) AND for a visitor using the public anon key, whose JWT has
-- no `sub`. auth.role() (request.jwt.claim.role, falling back to
-- request.jwt.claims->>'role') tells them apart: it is 'anon' for the visitor
-- and NULL/'service_role' for the trusted cases. Fails closed on anon.
CREATE OR REPLACE FUNCTION public.is_trusted_session()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT (select auth.uid()) IS NULL
     AND coalesce((select auth.role()), '') <> 'anon';
$$;

REVOKE EXECUTE ON FUNCTION public.is_trusted_session() FROM PUBLIC, anon, authenticated;
-- ─── #110: privilege escalation through profiles.role ───────────────────────
-- 20260823202400_user_roles.sql ran `REVOKE UPDATE (role)` on profiles, but
-- 20260826000000_table_grants.sql later granted table-level UPDATE (and default
-- privileges) to `authenticated`, which makes a column-level revoke
-- ineffective, and the owner-update policy does not restrict columns. Any
-- signed-in user could therefore set their own role to 'admin'.
--
-- A trigger is used instead of re-granting column lists because a column grant
-- silently leaves every future column outside of it. Same pattern as
-- enforce_status_change_privilege() for `status`.
--
-- Allowed to change the role:
--   * a trusted session with no end user (public.is_trusted_session()): service_role, the
--     signup trigger handle_new_user() (no JWT), migrations and seeds. An `anon`
--     request has no uid either, but its role is anon, so it is NOT trusted.
--   * an admin, which is how assign_user_role() works: it is SECURITY DEFINER
--     but auth.uid() still resolves to the calling admin.
CREATE OR REPLACE FUNCTION public.enforce_role_change_privilege()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_trusted_session()
     AND NOT coalesce(public.get_user_role((select auth.uid())) = 'admin', false) THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.role IS DISTINCT FROM 'usuario'::public.user_role THEN
        RAISE EXCEPTION 'insufficient_privilege' USING HINT = 'Only admins can set a role other than usuario';
      END IF;
    ELSIF NEW.role IS DISTINCT FROM OLD.role THEN
      RAISE EXCEPTION 'insufficient_privilege' USING HINT = 'Only admins can change roles';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.enforce_role_change_privilege() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS tr_profiles_role_guard ON public.profiles;
CREATE TRIGGER tr_profiles_role_guard
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.enforce_role_change_privilege();

-- ─── #111: moderation bypass on insert ──────────────────────────────────────
-- The INSERT policies on events/artists/venues are `with check (true)` and
-- check_creation_rate_limit() never touched `status`, so a client could insert
-- a row that is already 'verified' and skip the moderation queue. Force the
-- pending value ('unverified', see verification_status) unless the caller is a
-- moderator/admin or the session is trusted with no end user (service_role: the
-- cron adapters legitimately create verified rows).
CREATE OR REPLACE FUNCTION public.enforce_unverified_on_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_trusted_session() AND NOT public.is_moderator() THEN
    NEW.status := 'unverified';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.enforce_unverified_on_insert() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS tr_artists_status_on_insert ON public.artists;
CREATE TRIGGER tr_artists_status_on_insert
  BEFORE INSERT ON public.artists
  FOR EACH ROW EXECUTE FUNCTION public.enforce_unverified_on_insert();

DROP TRIGGER IF EXISTS tr_venues_status_on_insert ON public.venues;
CREATE TRIGGER tr_venues_status_on_insert
  BEFORE INSERT ON public.venues
  FOR EACH ROW EXECUTE FUNCTION public.enforce_unverified_on_insert();

DROP TRIGGER IF EXISTS tr_events_status_on_insert ON public.events;
CREATE TRIGGER tr_events_status_on_insert
  BEFORE INSERT ON public.events
  FOR EACH ROW EXECUTE FUNCTION public.enforce_unverified_on_insert();

-- ─── #113: event-photos bucket upload ───────────────────────────────────────
-- The upload policy only checked bucket_id. The app uploads to
-- `${eventId}/${Date.now()}.${ext}` (photo-actions.ts), so the first path
-- segment must be an event the uploader has an attendance row for. Compared as
-- text so a malformed path is simply rejected instead of failing a uuid cast.
DROP POLICY IF EXISTS "Authenticated upload event-photos" ON storage.objects;
CREATE POLICY "Authenticated upload event-photos"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'event-photos'
    AND EXISTS (
      SELECT 1 FROM public.attendance a
      WHERE a.user_id = (select auth.uid())
        AND a.event_id::text = (storage.foldername(name))[1]
    )
  );

-- The bucket was created by hand in the dashboard, so it may not exist in a
-- fresh database. Limits match photo-actions.ts (ALLOWED_TYPES, 5MB). Existing
-- objects stay readable ("Public read event-photos" is untouched).
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'event-photos', 'event-photos', true, 5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE
  SET file_size_limit = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

-- ─── #99: user_attends_event / get_user_role answered about anyone ──────────
-- Both are SECURITY DEFINER and accepted any user id, so any signed-in user
-- could probe other users' attendance and roles.
--
-- get_user_role: only answers about the caller. Every caller in the repo
-- passes auth.uid() (graphql context, is_moderator, the triggers). With no end
-- user in a trusted session (service_role) it still answers for any id; `anon` has
-- no EXECUTE.
CREATE OR REPLACE FUNCTION public.get_user_role(user_id uuid)
RETURNS public.user_role
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT p.role FROM public.profiles p
  WHERE p.id = user_id
    AND (public.is_trusted_session() OR user_id = (select auth.uid()));
$$;

-- user_attends_event: the one legitimate cross-user caller is addExpenseSplit,
-- which checks that the user a person shares an expense with attended the same
-- show. So it answers about the caller, or about another user only for an
-- event the caller also attends (co-participants).
CREATE OR REPLACE FUNCTION public.user_attends_event(check_event_id uuid, check_user_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT exists (
    SELECT 1 FROM public.attendance a
    WHERE a.event_id = check_event_id
      AND a.user_id = check_user_id
      AND (
        public.is_trusted_session()
        OR check_user_id = (select auth.uid())
        OR exists (
          SELECT 1 FROM public.attendance me
          WHERE me.event_id = check_event_id AND me.user_id = (select auth.uid())
        )
      )
  );
$$;

-- merge_artists, merge_venues, merge_events and approve_entity already guard
-- with is_moderator() (20260825060000, 20260919070000); nothing to change.

-- ─── #98: pg_graphql ────────────────────────────────────────────────────────
-- The extension exposes the whole schema at /graphql/v1. The app does not use
-- it (it runs its own GraphQL Yoga server under src/graphql/), so it is only
-- extra attack surface.
DROP EXTENSION IF EXISTS pg_graphql;

-- ─── EXECUTE grants ─────────────────────────────────────────────────────────
-- `revoke ... from public` does not remove the explicit EXECUTE that Supabase's
-- default privileges give `anon`, so revoke it explicitly (same reason
-- 20260919060000 revoked get_user_role from anon). The other functions this
-- migration defines are trigger helpers already revoked from anon above.
REVOKE EXECUTE ON FUNCTION public.user_attends_event(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.user_attends_event(uuid, uuid) TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.get_user_role(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_user_role(uuid) TO authenticated, service_role;
