export type OnboardingStatus = 'not_started' | 'in_progress' | 'completed' | 'skipped';

export type OnboardingStepNumber = 1 | 2 | 3 | 4;

export type OnboardingChecklistStepId =
  | 'account_created'
  | 'artists_selected'
  | 'first_show'
  | 'first_talon'
  | 'stats_explored';

export type OnboardingHintId =
  | 'archive_talon'
  | 'stats_logros'
  | 'agenda_upcoming';

export interface OnboardingState {
  status: OnboardingStatus;
  currentStep: OnboardingStepNumber;
  completedSteps: OnboardingChecklistStepId[];
  dismissedHints: OnboardingHintId[];
  selectedArtists: string[];
  checklistDismissed: boolean;
  updatedAt: string;
}

export interface OnboardingProgress {
  completed: number;
  total: number;
  percentage: number;
}

export const ONBOARDING_CHECKLIST_ORDER: readonly OnboardingChecklistStepId[] = [
  'account_created',
  'artists_selected',
  'first_show',
  'first_talon',
  'stats_explored',
] as const;

export const MAX_ONBOARDING_ARTISTS = 3;
