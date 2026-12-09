import { describe, expect, it } from 'vitest';
import {
  completeOnboardingStep,
  completeWelcomeFlow,
  createInitialOnboardingState,
  dismissOnboardingChecklist,
  dismissOnboardingHint,
  getOnboardingProgress,
  isOnboardingChecklistComplete,
  selectOnboardingArtists,
  setOnboardingStep,
  shouldShowChecklist,
  shouldShowHint,
  shouldShowOnboarding,
  skipOnboarding,
  startOnboarding,
} from './state';

describe('onboarding state machine', () => {
  it('starts with account_created completed (Endowed Progress Effect: 1/5 = 20%)', () => {
    const state = createInitialOnboardingState();
    expect(state.status).toBe('not_started');
    expect(state.currentStep).toBe(1);
    expect(state.completedSteps).toEqual(['account_created']);
    expect(getOnboardingProgress(state)).toEqual({
      completed: 1,
      total: 5,
      percentage: 20,
    });
  });

  it('transitions from not_started to in_progress on startOnboarding', () => {
    const initial = createInitialOnboardingState();
    const started = startOnboarding(initial);
    expect(started.status).toBe('in_progress');
    expect(started.currentStep).toBe(2);
  });

  it('caps selected artists at 3, deduplicates, and marks artists_selected', () => {
    const initial = createInitialOnboardingState();
    const updated = selectOnboardingArtists(initial, [
      'Babasónicos',
      'Charly García',
      'Babasónicos',
      'Wos',
      'Duki',
    ]);
    expect(updated.selectedArtists).toEqual(['Babasónicos', 'Charly García', 'Wos']);
    expect(updated.completedSteps).toContain('artists_selected');
  });

  it('tracks step navigation and welcome flow completion', () => {
    let state = createInitialOnboardingState();
    state = setOnboardingStep(state, 3);
    expect(state.currentStep).toBe(3);
    state = completeWelcomeFlow(state);
    expect(state.status).toBe('completed');
    expect(state.currentStep).toBe(4);
  });

  it('allows skipping onboarding at any point', () => {
    const initial = startOnboarding(createInitialOnboardingState());
    const skipped = skipOnboarding(initial);
    expect(skipped.status).toBe('skipped');
    expect(shouldShowOnboarding(false, skipped)).toBe(false);
  });

  it('hides checklist once all 5 steps are completed or when dismissed', () => {
    let state = createInitialOnboardingState();
    state = completeOnboardingStep(state, 'artists_selected');
    state = completeOnboardingStep(state, 'first_show');
    state = completeOnboardingStep(state, 'first_talon');
    expect(isOnboardingChecklistComplete(state)).toBe(false);
    expect(shouldShowChecklist(false, state)).toBe(true);

    state = completeOnboardingStep(state, 'stats_explored');
    expect(isOnboardingChecklistComplete(state)).toBe(true);
    expect(getOnboardingProgress(state)).toEqual({
      completed: 5,
      total: 5,
      percentage: 100,
    });
    expect(shouldShowChecklist(false, state)).toBe(false);

    const dismissed = dismissOnboardingChecklist(createInitialOnboardingState());
    expect(shouldShowChecklist(false, dismissed)).toBe(false);
  });

  it('remembers dismissed contextual hints', () => {
    let state = createInitialOnboardingState();
    expect(shouldShowHint(false, state, 'archive_talon')).toBe(true);
    state = dismissOnboardingHint(state, 'archive_talon');
    expect(shouldShowHint(false, state, 'archive_talon')).toBe(false);
    expect(shouldShowHint(false, state, 'stats_logros')).toBe(true);
  });

  it('never shows onboarding, checklist, or hints to demo users', () => {
    const state = createInitialOnboardingState();
    expect(shouldShowOnboarding(true, state)).toBe(false);
    expect(shouldShowChecklist(true, state)).toBe(false);
    expect(shouldShowHint(true, state, 'archive_talon')).toBe(false);
  });
});
