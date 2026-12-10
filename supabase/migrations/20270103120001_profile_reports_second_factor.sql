-- Require second factor (MFA when enrolled) on profile_reports.
create policy "Require second factor"
  on public.profile_reports
  as restrictive
  for all
  to authenticated
  using ((select public.mfa_satisfied()))
  with check ((select public.mfa_satisfied()));
