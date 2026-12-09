-- Add per-user onboarding state to profiles (NOT applied to production)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS onboarding_state jsonb DEFAULT NULL;

COMMENT ON COLUMN public.profiles.onboarding_state IS
  'Per-user first-run onboarding progress, dismissed contextual hints, and checklist state.';
