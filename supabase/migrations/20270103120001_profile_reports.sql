-- Profile abuse/harassment reports submitted by authenticated users.
CREATE TABLE IF NOT EXISTS public.profile_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  target_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reason text NOT NULL CHECK (char_length(trim(reason)) > 0 AND char_length(reason) <= 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT profile_reports_no_self_report CHECK (reporter_id <> target_user_id)
);

CREATE INDEX IF NOT EXISTS idx_profile_reports_reporter_created
  ON public.profile_reports (reporter_id, created_at DESC);

ALTER TABLE public.profile_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can insert own profile reports"
  ON public.profile_reports
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = reporter_id);
-- Require second factor (MFA when enrolled) on profile_reports.
create policy "Require second factor"
  on public.profile_reports
  as restrictive
  for all
  to authenticated
  using ((select public.mfa_satisfied()))
  with check ((select public.mfa_satisfied()));
