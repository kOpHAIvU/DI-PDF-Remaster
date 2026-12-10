import { useCallback, useMemo, useState } from 'react';

import { ONBOARDING_STEPS } from '~/constants/onboarding';
import { useAuth } from '~/contexts/AuthContext';
import { useLibrary } from '~/contexts/LibraryContext';
import { ACCESS, RecentDocument } from '~/services/types';
import { hideOnboarding, OnboardingStep, readOnboarding } from '~/utils/onboarding';
import { readRecentSearches } from '~/utils/recentSearches';

export interface OnboardingStepState {
  id: OnboardingStep;
  done: boolean;
}

/**
 * The "Get set up" checklist on Recent (first-visit plan R4, phase 1). Each step is worked out from what the page
 * already knows, so nothing new is sent to the server:
 * - upload: you own a file; folder: you have a folder; share: one of your files in Recent is shared;
 * - search: this browser has a recent search; markup: the viewer saved an annotation of yours in this browser.
 * Hidden for good with Hide, or with Close once everything is done. Someone who has already done every step never
 * sees it: the "all set" state only shows after a step was open on this visit.
 */
export function useOnboarding(rows: RecentDocument[], isLoading: boolean) {
  const { profile } = useAuth();
  const userId = profile?._id;
  const library = useLibrary();
  const [hidden, setHidden] = useState(() => readOnboarding(userId).hidden);
  const [sawOpenStep, setSawOpenStep] = useState(false);

  // Re-read this browser's records when a search may have run or the library changed.
  const { searchOpen, version, counts, folders, foldersLoaded } = library;
  const stored = useMemo(
    () => ({ steps: readOnboarding(userId).steps, searched: readRecentSearches(userId).length > 0 }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- searchOpen and version are the re-read triggers.
    [userId, searchOpen, version],
  );

  const steps = useMemo<OnboardingStepState[]>(() => {
    const owned = rows.filter((row) => row.access === ACCESS.OWNER);
    const done: Record<OnboardingStep, boolean> = {
      upload: (counts?.myFiles ?? 0) > 0 || owned.length > 0,
      markup: Boolean(stored.steps.markup),
      folder: folders.length > 0,
      search: stored.searched,
      share: owned.some((row) => row.sharing.kind !== 'private'),
    };
    return ONBOARDING_STEPS.map((id) => ({ id, done: done[id] }));
  }, [rows, counts, folders, stored]);

  const doneCount = steps.filter((step) => step.done).length;
  const allDone = doneCount === steps.length;
  const ready = !isLoading && foldersLoaded;
  // Adjusting state while rendering (React's documented pattern): no extra effect pass.
  if (ready && !allDone && !sawOpenStep) setSawOpenStep(true);

  const hide = useCallback(() => {
    hideOnboarding(userId);
    setHidden(true);
  }, [userId]);

  return {
    visible: ready && !hidden && (!allDone || sawOpenStep),
    steps,
    doneCount,
    allDone,
    hide,
  };
}
