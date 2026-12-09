'use client';

import {
  ONBOARDING_CHECKLIST_ORDER,
  type OnboardingChecklistStepId,
  type OnboardingState,
} from '../types';
import { getOnboardingProgress, shouldShowChecklist } from '../state';

export interface ChecklistCopy {
  title: string;
  progress: string;
  dismiss: string;
  items: Record<OnboardingChecklistStepId, string>;
}

interface OnboardingChecklistProps {
  state: OnboardingState | null;
  isDemo: boolean;
  copy: ChecklistCopy;
  onDismiss: () => void;
  onStepClick?: (stepId: OnboardingChecklistStepId) => void;
}

export function OnboardingChecklist({
  state,
  isDemo,
  copy,
  onDismiss,
  onStepClick,
}: OnboardingChecklistProps) {
  if (!shouldShowChecklist(isDemo, state) || !state) {
    return null;
  }

  const { completed, total, percentage } = getOnboardingProgress(state);
  const progressText = copy.progress
    .replace('{completed}', String(completed))
    .replace('{total}', String(total));

  return (
    <section
      aria-label={copy.title}
      className="rounded-2xl border border-neutral-800 bg-neutral-950 p-5 text-neutral-100 motion-reduce:transition-none"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="font-display text-xl uppercase tracking-tight text-white">
          {copy.title}
        </h2>
        <div className="flex items-center gap-3">
          <span className="font-mono text-xs text-neutral-400" aria-live="polite">
            {progressText}
          </span>
          <button
            type="button"
            onClick={onDismiss}
            aria-label={copy.dismiss}
            className="font-mono text-xs uppercase text-neutral-400 hover:text-white focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            ×
          </button>
        </div>
      </div>

      <div
        role="progressbar"
        aria-valuenow={percentage}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={progressText}
        className="mb-4 h-2 w-full overflow-hidden rounded-full bg-neutral-800"
      >
        <div
          className="h-full bg-amber-400 transition-all duration-300 motion-reduce:transition-none"
          style={{ width: `${percentage}%` }}
        />
      </div>

      <ul className="space-y-2">
        {ONBOARDING_CHECKLIST_ORDER.map((stepId) => {
          const done = state.completedSteps.includes(stepId);
          return (
            <li key={stepId}>
              <button
                type="button"
                onClick={() => onStepClick?.(stepId)}
                disabled={done}
                className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-1.5 text-left font-sans text-sm transition motion-reduce:transition-none ${
                  done
                    ? 'text-neutral-500 line-through'
                    : 'text-neutral-200 hover:bg-neutral-900'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border font-mono text-xs ${
                    done
                      ? 'border-amber-400 bg-amber-400 text-neutral-950'
                      : 'border-neutral-600 text-transparent'
                  }`}
                >
                  ✓
                </span>
                <span>{copy.items[stepId]}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
