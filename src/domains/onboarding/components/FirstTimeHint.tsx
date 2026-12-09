'use client';

import type { OnboardingHintId, OnboardingState } from '../types';
import { shouldShowHint } from '../state';

interface FirstTimeHintProps {
  hintId: OnboardingHintId;
  state: OnboardingState | null;
  isDemo: boolean;
  message: string;
  dismissLabel: string;
  onDismiss: (hintId: OnboardingHintId) => void;
}

export function FirstTimeHint({
  hintId,
  state,
  isDemo,
  message,
  dismissLabel,
  onDismiss,
}: FirstTimeHintProps) {
  if (!shouldShowHint(isDemo, state, hintId)) {
    return null;
  }

  return (
    <aside
      role="note"
      aria-label={message}
      className="flex items-center justify-between gap-4 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-amber-100 motion-reduce:transition-none"
    >
      <p className="font-sans text-sm">{message}</p>
      <button
        type="button"
        onClick={() => onDismiss(hintId)}
        className="shrink-0 rounded-md border border-amber-400/40 px-2.5 py-1 font-mono text-xs uppercase text-amber-200 hover:bg-amber-400/20 focus-visible:outline-2 focus-visible:outline-amber-400"
      >
        {dismissLabel}
      </button>
    </aside>
  );
}
