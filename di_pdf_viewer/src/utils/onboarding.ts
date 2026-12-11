import { ONBOARDING_KEY, ONBOARDING_STEPS } from '~/constants/onboarding';

export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

/** What this browser remembers about one user's checklist. */
export interface OnboardingState {
  /** Hidden with "Hide" or closed after "You're all set": never shown again. */
  hidden: boolean;
  /** Steps the page can't work out from the API, with when they happened (ISO 8601). */
  steps: Partial<Record<OnboardingStep, string>>;
}

const EMPTY: OnboardingState = { hidden: false, steps: {} };

export function readOnboarding(userId: string | undefined): OnboardingState {
  if (!userId || typeof window === 'undefined') return EMPTY;
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(ONBOARDING_KEY + userId) ?? 'null');
    if (!parsed || typeof parsed !== 'object') return EMPTY;
    const { hidden, steps } = parsed as Partial<OnboardingState>;
    const known = Object.entries(steps && typeof steps === 'object' ? steps : {}).filter(
      (entry): entry is [OnboardingStep, string] =>
        (ONBOARDING_STEPS as readonly string[]).includes(entry[0]) && typeof entry[1] === 'string',
    );
    return { hidden: hidden === true, steps: Object.fromEntries(known) };
  } catch {
    return EMPTY;
  }
}

function writeOnboarding(userId: string, state: OnboardingState) {
  try {
    window.localStorage.setItem(ONBOARDING_KEY + userId, JSON.stringify(state));
  } catch {
    // Storage full or blocked: the checklist then only reflects what the API shows.
  }
}

/** Records a step that only this browser can see (e.g. the first saved annotation). Keeps the first date. */
export function markOnboardingStep(userId: string | undefined, step: OnboardingStep) {
  if (!userId || typeof window === 'undefined') return;
  const state = readOnboarding(userId);
  if (state.steps[step]) return;
  writeOnboarding(userId, { ...state, steps: { ...state.steps, [step]: new Date().toISOString() } });
}

export function hideOnboarding(userId: string | undefined) {
  if (!userId || typeof window === 'undefined') return;
  writeOnboarding(userId, { ...readOnboarding(userId), hidden: true });
}
