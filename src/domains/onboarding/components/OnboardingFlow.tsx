'use client';

import { useEffect, useRef, useState } from 'react';
import {
  MAX_ONBOARDING_ARTISTS,
  type OnboardingState,
  type OnboardingStepNumber,
} from '../types';
import {
  completeOnboardingStep,
  completeWelcomeFlow,
  selectOnboardingArtists,
  setOnboardingStep,
  skipOnboarding,
  startOnboarding,
} from '../state';

export interface OnboardingCopy {
  stepLabel: string;
  welcome: {
    title: string;
    subtitle: string;
    cta: string;
    skip: string;
  };
  artists: {
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    selectedCount: string;
    continue: string;
    skip: string;
  };
  show: {
    title: string;
    subtitle: string;
    markWent: string;
    addUpcoming: string;
    skip: string;
  };
  talon: {
    title: string;
    subtitle: string;
    cta: string;
  };
}

interface OnboardingFlowProps {
  initialState: OnboardingState;
  isDemo: boolean;
  copy: OnboardingCopy;
  suggestedArtists?: string[];
  onStateChange?: (next: OnboardingState) => void;
  onMarkFirstShow?: (artist: string, mode: 'went' | 'upcoming') => Promise<void> | void;
  onFinish?: () => void;
}

const DEFAULT_ARTISTS = [
  'Babasónicos',
  'Charly García',
  'Wos',
  'Duki',
  'Radiohead',
  'Dillom',
  'Fito Páez',
  'Soda Stereo',
];

export function OnboardingFlow({
  initialState,
  isDemo,
  copy,
  suggestedArtists = DEFAULT_ARTISTS,
  onStateChange,
  onMarkFirstShow,
  onFinish,
}: OnboardingFlowProps) {
  const [state, setState] = useState<OnboardingState>(initialState);
  const [query, setQuery] = useState('');
  const [isSubmittingShow, setIsSubmittingShow] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, [state.currentStep]);

  if (isDemo || state.status === 'completed' || state.status === 'skipped') {
    return null;
  }

  const updateState = (next: OnboardingState) => {
    setState(next);
    onStateChange?.(next);
  };

  const handleStart = () => {
    updateState(startOnboarding(state));
  };

  const handleSkip = () => {
    updateState(skipOnboarding(state));
    onFinish?.();
  };

  const handleToggleArtist = (artist: string) => {
    const exists = state.selectedArtists.includes(artist);
    const nextArtists = exists
      ? state.selectedArtists.filter((a) => a !== artist)
      : state.selectedArtists.length < MAX_ONBOARDING_ARTISTS
        ? [...state.selectedArtists, artist]
        : state.selectedArtists;
    updateState(selectOnboardingArtists(state, nextArtists));
  };

  const handleGoToStep = (step: OnboardingStepNumber) => {
    updateState(setOnboardingStep(state, step));
  };

  const handleFirstShow = async (mode: 'went' | 'upcoming') => {
    setIsSubmittingShow(true);
    try {
      const primaryArtist = state.selectedArtists[0] ?? suggestedArtists[0] ?? 'Babasónicos';
      await onMarkFirstShow?.(primaryArtist, mode);
      let next = completeOnboardingStep(state, 'first_show');
      if (mode === 'went') {
        next = completeOnboardingStep(next, 'first_talon');
      }
      next = setOnboardingStep(next, 4);
      updateState(next);
    } finally {
      setIsSubmittingShow(false);
    }
  };

  const handleFinish = () => {
    updateState(completeWelcomeFlow(state));
    onFinish?.();
  };

  const filteredArtists = suggestedArtists.filter((artist) =>
    artist.toLowerCase().includes(query.trim().toLowerCase()),
  );

  const stepText = copy.stepLabel
    .replace('{current}', String(state.currentStep))
    .replace('{total}', '4');

  const selectedCountText = copy.artists.selectedCount.replace(
    '{count}',
    String(state.selectedArtists.length),
  );

  return (
    <section
      aria-label="Onboarding"
      className="mx-auto w-full max-w-xl rounded-2xl border border-neutral-800 bg-neutral-950 p-6 text-neutral-100 shadow-2xl motion-reduce:transition-none"
    >
      <div className="mb-6 flex items-center justify-between">
        <span className="font-mono text-xs uppercase tracking-widest text-neutral-400">
          {stepText}
        </span>
        <button
          type="button"
          onClick={handleSkip}
          className="font-mono text-xs uppercase tracking-wider text-neutral-400 underline-offset-4 hover:text-white hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
        >
          {copy.welcome.skip}
        </button>
      </div>

      {state.currentStep === 1 && (
        <div className="space-y-4">
          <h1
            ref={headingRef}
            tabIndex={-1}
            className="font-display text-3xl uppercase tracking-tight text-white outline-none"
          >
            {copy.welcome.title}
          </h1>
          <p className="font-sans text-base text-neutral-300">{copy.welcome.subtitle}</p>
          <div className="pt-2">
            <button
              type="button"
              onClick={handleStart}
              className="rounded-lg bg-amber-400 px-5 py-2.5 font-sans text-sm font-semibold text-neutral-950 transition hover:bg-amber-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 motion-reduce:transition-none"
            >
              {copy.welcome.cta}
            </button>
          </div>
        </div>
      )}

      {state.currentStep === 2 && (
        <div className="space-y-4">
          <h1
            ref={headingRef}
            tabIndex={-1}
            className="font-display text-3xl uppercase tracking-tight text-white outline-none"
          >
            {copy.artists.title}
          </h1>
          <p className="font-sans text-sm text-neutral-300">{copy.artists.subtitle}</p>

          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={copy.artists.searchPlaceholder}
            aria-label={copy.artists.searchPlaceholder}
            className="w-full rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 font-sans text-sm text-white placeholder:text-neutral-500 focus-visible:outline-2 focus-visible:outline-amber-400"
          />

          <div className="flex flex-wrap gap-2" role="group" aria-label={copy.artists.title}>
            {filteredArtists.map((artist) => {
              const selected = state.selectedArtists.includes(artist);
              return (
                <button
                  key={artist}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => handleToggleArtist(artist)}
                  className={`rounded-full border px-3.5 py-1.5 font-sans text-sm transition motion-reduce:transition-none ${
                    selected
                      ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                      : 'border-neutral-700 bg-neutral-900 text-neutral-300 hover:border-neutral-500'
                  }`}
                >
                  {selected ? `✓ ${artist}` : artist}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-2">
            <span className="font-mono text-xs text-neutral-400" aria-live="polite">
              {selectedCountText}
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => handleGoToStep(3)}
                className="font-mono text-xs uppercase text-neutral-400 hover:text-white"
              >
                {copy.artists.skip}
              </button>
              <button
                type="button"
                onClick={() => handleGoToStep(3)}
                className="rounded-lg bg-amber-400 px-4 py-2 font-sans text-sm font-semibold text-neutral-950 hover:bg-amber-300"
              >
                {copy.artists.continue}
              </button>
            </div>
          </div>
        </div>
      )}

      {state.currentStep === 3 && (
        <div className="space-y-4">
          <h1
            ref={headingRef}
            tabIndex={-1}
            className="font-display text-3xl uppercase tracking-tight text-white outline-none"
          >
            {copy.show.title}
          </h1>
          <p className="font-sans text-sm text-neutral-300">{copy.show.subtitle}</p>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              disabled={isSubmittingShow}
              onClick={() => handleFirstShow('went')}
              className="rounded-lg bg-amber-400 px-4 py-2.5 font-sans text-sm font-semibold text-neutral-950 hover:bg-amber-300 disabled:opacity-50"
            >
              {copy.show.markWent}
            </button>
            <button
              type="button"
              disabled={isSubmittingShow}
              onClick={() => handleFirstShow('upcoming')}
              className="rounded-lg border border-neutral-700 bg-neutral-900 px-4 py-2.5 font-sans text-sm font-semibold text-white hover:border-neutral-500 disabled:opacity-50"
            >
              {copy.show.addUpcoming}
            </button>
            <button
              type="button"
              onClick={handleFinish}
              className="font-mono text-xs uppercase text-neutral-400 hover:text-white"
            >
              {copy.show.skip}
            </button>
          </div>
        </div>
      )}

      {state.currentStep === 4 && (
        <div className="space-y-4">
          <h1
            ref={headingRef}
            tabIndex={-1}
            className="font-display text-3xl uppercase tracking-tight text-white outline-none"
          >
            {copy.talon.title}
          </h1>
          <p className="font-sans text-sm text-neutral-300">{copy.talon.subtitle}</p>
          <div className="pt-2">
            <button
              type="button"
              onClick={handleFinish}
              className="rounded-lg bg-amber-400 px-5 py-2.5 font-sans text-sm font-semibold text-neutral-950 hover:bg-amber-300"
            >
              {copy.talon.cta}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
