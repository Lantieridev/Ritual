import type { SupabaseClient } from '@supabase/supabase-js';
import { createInitialOnboardingState } from './state';
import type { OnboardingState } from './types';

export async function getOnboardingState(
  supabase: SupabaseClient,
  userId: string,
  isDemo: boolean,
): Promise<OnboardingState | null> {
  if (isDemo) return null;

  const { data, error } = await supabase
    .from('profiles')
    .select('onboarding_state')
    .eq('id', userId)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  const raw = data.onboarding_state as OnboardingState | null;
  if (!raw) {
    return createInitialOnboardingState();
  }

  return raw;
}

export async function saveOnboardingState(
  supabase: SupabaseClient,
  userId: string,
  state: OnboardingState,
  isDemo: boolean,
): Promise<{ ok: boolean; error?: string }> {
  if (isDemo) {
    return { ok: false, error: 'Demo accounts cannot persist onboarding state' };
  }

  const { error } = await supabase
    .from('profiles')
    .update({ onboarding_state: state })
    .eq('id', userId);

  if (error) {
    return { ok: false, error: error.message };
  }

  return { ok: true };
}
