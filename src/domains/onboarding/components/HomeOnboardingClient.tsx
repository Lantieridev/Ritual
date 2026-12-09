'use client';

import { useState } from 'react';
import { shouldShowChecklist, shouldShowOnboarding, dismissOnboardingChecklist } from '../state';
import type { OnboardingState } from '../types';
import { OnboardingFlow, type OnboardingCopy } from './OnboardingFlow';
import { OnboardingChecklist, type ChecklistCopy } from './OnboardingChecklist';

interface HomeOnboardingClientProps {
  initialState: OnboardingState | null;
  isDemo: boolean;
  onboardingCopy: OnboardingCopy;
  checklistCopy: ChecklistCopy;
}

export function HomeOnboardingClient({
  initialState,
  isDemo,
  onboardingCopy,
  checklistCopy,
}: HomeOnboardingClientProps) {
  const [state, setState] = useState<OnboardingState | null>(initialState);

  if (isDemo || !state) {
    return null;
  }

  const persistState = async (next: OnboardingState) => {
    setState(next);
    try {
      await fetch('/api/onboarding', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'set_step', step: next.currentStep }),
      });
    } catch {
      // Graceful fallback: keep local UI state if API is unavailable
    }
  };

  const handleDismissChecklist = async () => {
    const next = dismissOnboardingChecklist(state);
    setState(next);
    try {
      await fetch('/api/onboarding', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'dismiss_checklist' }),
      });
    } catch {
      // Graceful fallback
    }
  };

  return (
    <div className="mb-6 space-y-4">
      {shouldShowOnboarding(isDemo, state) && (
        <OnboardingFlow
          initialState={state}
          isDemo={isDemo}
          copy={onboardingCopy}
          onStateChange={persistState}
        />
      )}
      {shouldShowChecklist(isDemo, state) && (
        <OnboardingChecklist
          state={state}
          isDemo={isDemo}
          copy={checklistCopy}
          onDismiss={handleDismissChecklist}
        />
      )}
    </div>
  );
}
