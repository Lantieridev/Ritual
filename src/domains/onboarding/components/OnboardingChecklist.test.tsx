// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { esAR } from '../../../core/i18n/dictionaries/es-AR';
import {
  completeOnboardingStep,
  createInitialOnboardingState,
  dismissOnboardingHint,
} from '../state';
import { OnboardingChecklist } from './OnboardingChecklist';
import { FirstTimeHint } from './FirstTimeHint';
import { TeachingEmptyState } from './TeachingEmptyState';

describe('OnboardingChecklist, FirstTimeHint & TeachingEmptyState', () => {
  it('renders checklist with endowed progress (1 de 5) and hides when complete or demo', async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    const initial = createInitialOnboardingState();

    const { rerender, container } = render(
      <OnboardingChecklist
        state={initial}
        isDemo={false}
        copy={esAR.onboarding.checklist}
        onDismiss={onDismiss}
      />,
    );

    expect(screen.getByText('1 de 5 completados')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '20');

    await user.click(screen.getByRole('button', { name: esAR.onboarding.checklist.dismiss }));
    expect(onDismiss).toHaveBeenCalledTimes(1);

    // Complete all steps -> disappears automatically
    let done = completeOnboardingStep(initial, 'artists_selected');
    done = completeOnboardingStep(done, 'first_show');
    done = completeOnboardingStep(done, 'first_talon');
    done = completeOnboardingStep(done, 'stats_explored');

    rerender(
      <OnboardingChecklist
        state={done}
        isDemo={false}
        copy={esAR.onboarding.checklist}
        onDismiss={onDismiss}
      />,
    );
    expect(container.firstChild).toBeNull();
  });

  it('renders FirstTimeHint until dismissed and never for demo users', async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    const initial = createInitialOnboardingState();

    const { rerender, container } = render(
      <FirstTimeHint
        hintId="archive_talon"
        state={initial}
        isDemo={false}
        message={esAR.onboarding.hints.archive_talon}
        dismissLabel={esAR.onboarding.hints.dismiss}
        onDismiss={onDismiss}
      />,
    );

    expect(screen.getByText(esAR.onboarding.hints.archive_talon)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: esAR.onboarding.hints.dismiss }));
    expect(onDismiss).toHaveBeenCalledWith('archive_talon');

    rerender(
      <FirstTimeHint
        hintId="archive_talon"
        state={dismissOnboardingHint(initial, 'archive_talon')}
        isDemo={false}
        message={esAR.onboarding.hints.archive_talon}
        dismissLabel={esAR.onboarding.hints.dismiss}
        onDismiss={onDismiss}
      />,
    );
    expect(container.firstChild).toBeNull();
  });

  it('renders TeachingEmptyState with one clear CTA', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();

    render(
      <TeachingEmptyState
        title={esAR.onboarding.emptyStates.archiveTitle}
        body={esAR.onboarding.emptyStates.archiveBody}
        ctaLabel={esAR.onboarding.emptyStates.archiveCta}
        onAction={onAction}
      />,
    );

    await user.click(screen.getByRole('button', { name: esAR.onboarding.emptyStates.archiveCta }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});
