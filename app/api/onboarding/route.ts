import { NextResponse } from 'next/server';
import { createClient } from '../../../src/core/lib/supabase/server';
import { createRateLimiter, getClientIpFromHeaders, rateLimitResponse } from '../../../src/core/lib/rate-limit';

const onboardingLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 60 });
import { isDemoAccount } from '../../../src/core/auth/demo-flag';
import {
  completeOnboardingStep,
  completeWelcomeFlow,
  createInitialOnboardingState,
  dismissOnboardingChecklist,
  dismissOnboardingHint,
  selectOnboardingArtists,
  setOnboardingStep,
  skipOnboarding,
  startOnboarding,
} from '../../../src/domains/onboarding/state';
import { getOnboardingState, saveOnboardingState } from '../../../src/domains/onboarding/service';
import {
  ONBOARDING_CHECKLIST_ORDER,
  type OnboardingChecklistStepId,
  type OnboardingHintId,
  type OnboardingStepNumber,
} from '../../../src/domains/onboarding/types';

const VALID_STEP_NUMBERS = new Set<OnboardingStepNumber>([1, 2, 3, 4]);
const VALID_HINT_IDS = new Set<OnboardingHintId>(['archive_talon', 'stats_logros', 'agenda_upcoming']);

function parseOnboardingAction(raw: unknown): OnboardingAction | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return null;
  }
  const record = raw as Record<string, unknown>;
  switch (record.type) {
    case 'start':
    case 'complete_welcome':
    case 'skip':
    case 'dismiss_checklist':
      return { type: record.type };
    case 'set_step':
      if (typeof record.step !== 'number' || !VALID_STEP_NUMBERS.has(record.step as OnboardingStepNumber)) {
        return null;
      }
      return { type: 'set_step', step: record.step as OnboardingStepNumber };
    case 'select_artists':
      if (!Array.isArray(record.artists) || !record.artists.every((item) => typeof item === 'string')) {
        return null;
      }
      return { type: 'select_artists', artists: record.artists };
    case 'complete_step':
      if (
        typeof record.stepId !== 'string' ||
        !ONBOARDING_CHECKLIST_ORDER.includes(record.stepId as OnboardingChecklistStepId)
      ) {
        return null;
      }
      return { type: 'complete_step', stepId: record.stepId as OnboardingChecklistStepId };
    case 'dismiss_hint':
      if (typeof record.hintId !== 'string' || !VALID_HINT_IDS.has(record.hintId as OnboardingHintId)) {
        return null;
      }
      return { type: 'dismiss_hint', hintId: record.hintId as OnboardingHintId };
    default:
      return null;
  }
}

type OnboardingAction =
  | { type: 'start' }
  | { type: 'set_step'; step: OnboardingStepNumber }
  | { type: 'select_artists'; artists: string[] }
  | { type: 'complete_step'; stepId: OnboardingChecklistStepId }
  | { type: 'complete_welcome' }
  | { type: 'skip' }
  | { type: 'dismiss_hint'; hintId: OnboardingHintId }
  | { type: 'dismiss_checklist' };

export async function GET(request: Request) {
  const limit = onboardingLimiter.check(getClientIpFromHeaders(request.headers));
  if (!limit.allowed) return rateLimitResponse(limit.retryAfterSeconds);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const isDemo = isDemoAccount(user);
  if (isDemo) {
    return NextResponse.json({ isDemo: true, state: null });
  }

  const state = await getOnboardingState(supabase, user.id, false);
  return NextResponse.json({ isDemo: false, state });
}

export async function PATCH(request: Request) {
  const limit = onboardingLimiter.check(getClientIpFromHeaders(request.headers));
  if (!limit.allowed) return rateLimitResponse(limit.retryAfterSeconds);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const isDemo = isDemoAccount(user);
  if (isDemo) {
    return NextResponse.json({ error: 'Demo accounts cannot update onboarding' }, { status: 403 });
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const action = parseOnboardingAction(rawBody);
  if (!action) {
    return NextResponse.json({ error: 'Invalid onboarding action' }, { status: 400 });
  }

  const current = (await getOnboardingState(supabase, user.id, false)) ?? createInitialOnboardingState();
  let next = current;

  switch (action.type) {
    case 'start':
      next = startOnboarding(current);
      break;
    case 'set_step':
      next = setOnboardingStep(current, action.step);
      break;
    case 'select_artists':
      next = selectOnboardingArtists(current, action.artists);
      break;
    case 'complete_step':
      next = completeOnboardingStep(current, action.stepId);
      break;
    case 'complete_welcome':
      next = completeWelcomeFlow(current);
      break;
    case 'skip':
      next = skipOnboarding(current);
      break;
    case 'dismiss_hint':
      next = dismissOnboardingHint(current, action.hintId);
      break;
    case 'dismiss_checklist':
      next = dismissOnboardingChecklist(current);
      break;
    default:
      return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  }

  const saved = await saveOnboardingState(supabase, user.id, next, false);
  if (!saved.ok) {
    return NextResponse.json({ error: saved.error ?? 'Failed to save' }, { status: 500 });
  }

  return NextResponse.json({ state: next });
}
