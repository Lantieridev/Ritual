import {
  MAX_ONBOARDING_ARTISTS,
  ONBOARDING_CHECKLIST_ORDER,
  type OnboardingChecklistStepId,
  type OnboardingHintId,
  type OnboardingProgress,
  type OnboardingState,
  type OnboardingStepNumber,
} from './types';

function nowIso(): string {
  return new Date().toISOString();
}

function uniqueSteps(steps: OnboardingChecklistStepId[]): OnboardingChecklistStepId[] {
  return Array.from(new Set(steps));
}

/**
 * Creates the initial onboarding state for a newly registered user.
 * Applies the Endowed Progress Effect: `account_created` starts completed (1/5 = 20%).
 */
export function createInitialOnboardingState(): OnboardingState {
  return {
    status: 'not_started',
    currentStep: 1,
    completedSteps: ['account_created'],
    dismissedHints: [],
    selectedArtists: [],
    checklistDismissed: false,
    updatedAt: nowIso(),
  };
}

export function startOnboarding(state: OnboardingState): OnboardingState {
  return {
    ...state,
    status: 'in_progress',
    currentStep: state.currentStep === 1 ? 2 : state.currentStep,
    updatedAt: nowIso(),
  };
}

export function setOnboardingStep(
  state: OnboardingState,
  step: OnboardingStepNumber,
): OnboardingState {
  return {
    ...state,
    status: state.status === 'not_started' ? 'in_progress' : state.status,
    currentStep: step,
    updatedAt: nowIso(),
  };
}

export function selectOnboardingArtists(
  state: OnboardingState,
  artists: string[],
): OnboardingState {
  const normalized = Array.from(
    new Set(artists.map((a) => a.trim()).filter(Boolean)),
  ).slice(0, MAX_ONBOARDING_ARTISTS);

  const completedSteps =
    normalized.length > 0
      ? uniqueSteps([...state.completedSteps, 'artists_selected'])
      : state.completedSteps.filter((s) => s !== 'artists_selected');

  return {
    ...state,
    status: 'in_progress',
    selectedArtists: normalized,
    completedSteps,
    updatedAt: nowIso(),
  };
}

export function completeOnboardingStep(
  state: OnboardingState,
  stepId: OnboardingChecklistStepId,
): OnboardingState {
  const completedSteps = uniqueSteps([...state.completedSteps, stepId]);
  const allDone = ONBOARDING_CHECKLIST_ORDER.every((id) => completedSteps.includes(id));

  return {
    ...state,
    status: allDone ? 'completed' : state.status === 'not_started' ? 'in_progress' : state.status,
    completedSteps,
    updatedAt: nowIso(),
  };
}

export function completeWelcomeFlow(state: OnboardingState): OnboardingState {
  return {
    ...state,
    status: 'completed',
    currentStep: 4,
    updatedAt: nowIso(),
  };
}

export function skipOnboarding(state: OnboardingState): OnboardingState {
  return {
    ...state,
    status: 'skipped',
    updatedAt: nowIso(),
  };
}

export function dismissOnboardingHint(
  state: OnboardingState,
  hintId: OnboardingHintId,
): OnboardingState {
  if (state.dismissedHints.includes(hintId)) {
    return state;
  }

  return {
    ...state,
    dismissedHints: [...state.dismissedHints, hintId],
    updatedAt: nowIso(),
  };
}

export function dismissOnboardingChecklist(state: OnboardingState): OnboardingState {
  return {
    ...state,
    checklistDismissed: true,
    updatedAt: nowIso(),
  };
}

export function getOnboardingProgress(state: OnboardingState): OnboardingProgress {
  const total = ONBOARDING_CHECKLIST_ORDER.length;
  const completed = ONBOARDING_CHECKLIST_ORDER.filter((id) =>
    state.completedSteps.includes(id),
  ).length;
  const percentage = Math.round((completed / total) * 100);

  return { completed, total, percentage };
}

export function isOnboardingChecklistComplete(state: OnboardingState): boolean {
  return ONBOARDING_CHECKLIST_ORDER.every((id) => state.completedSteps.includes(id));
}

export function shouldShowOnboarding(isDemo: boolean, state: OnboardingState | null): boolean {
  if (isDemo || !state) return false;
  return state.status === 'not_started' || state.status === 'in_progress';
}

export function shouldShowChecklist(isDemo: boolean, state: OnboardingState | null): boolean {
  if (isDemo || !state) return false;
  if (state.checklistDismissed) return false;
  return !isOnboardingChecklistComplete(state);
}

export function shouldShowHint(
  isDemo: boolean,
  state: OnboardingState | null,
  hintId: OnboardingHintId,
): boolean {
  if (isDemo || !state) return false;
  return !state.dismissedHints.includes(hintId);
}
