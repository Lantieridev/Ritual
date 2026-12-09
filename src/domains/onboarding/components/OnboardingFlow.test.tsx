// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { esAR } from '../../../core/i18n/dictionaries/es-AR';
import { createInitialOnboardingState } from '../state';
import { OnboardingFlow } from './OnboardingFlow';

describe('OnboardingFlow', () => {
  it('renders nothing for demo users', () => {
    const { container } = render(
      <OnboardingFlow
        initialState={createInitialOnboardingState()}
        isDemo={true}
        copy={esAR.onboarding}
      />,
    );
    expect(container.firstChild).toBeNull();
  });

  it('walks through welcome -> pick 3 artists -> mark first show -> first talon', async () => {
    const user = userEvent.setup();
    const onMarkFirstShow = vi.fn();
    const onFinish = vi.fn();

    render(
      <OnboardingFlow
        initialState={createInitialOnboardingState()}
        isDemo={false}
        copy={esAR.onboarding}
        onMarkFirstShow={onMarkFirstShow}
        onFinish={onFinish}
      />,
    );

    // Step 1: Welcome
    expect(screen.getByRole('heading', { name: esAR.onboarding.welcome.title })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: esAR.onboarding.welcome.cta }));

    // Step 2: Pick 3 artists
    expect(screen.getByRole('heading', { name: esAR.onboarding.artists.title })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Babasónicos' }));
    await user.click(screen.getByRole('button', { name: 'Charly García' }));
    await user.click(screen.getByRole('button', { name: 'Wos' }));
    expect(screen.getByText('3 de 3 elegidos')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: esAR.onboarding.artists.continue }));

    // Step 3: Mark first show
    expect(screen.getByRole('heading', { name: esAR.onboarding.show.title })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: esAR.onboarding.show.markWent }));
    expect(onMarkFirstShow).toHaveBeenCalledWith('Babasónicos', 'went');

    // Step 4: First talon
    expect(screen.getByRole('heading', { name: esAR.onboarding.talon.title })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: esAR.onboarding.talon.cta }));
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it('allows skipping onboarding immediately', async () => {
    const user = userEvent.setup();
    const onFinish = vi.fn();

    render(
      <OnboardingFlow
        initialState={createInitialOnboardingState()}
        isDemo={false}
        copy={esAR.onboarding}
        onFinish={onFinish}
      />,
    );

    await user.click(screen.getByRole('button', { name: esAR.onboarding.welcome.skip }));
    expect(onFinish).toHaveBeenCalledTimes(1);
  });
});
