import { useEffect, useState } from 'react';

const secondsUntil = (targetMs: number) => Math.max(0, Math.ceil((targetMs - Date.now()) / 1000));

/**
 * Whole seconds left until `targetMs` (epoch ms), ticking once per second; 0 once reached.
 * Derived from the wall clock, so it stays accurate when the tab is throttled in the background.
 */
export function useCountdown(targetMs: number) {
  const [secondsLeft, setSecondsLeft] = useState(() => secondsUntil(targetMs));

  useEffect(() => {
    setSecondsLeft(secondsUntil(targetMs));
    if (secondsUntil(targetMs) === 0) return undefined;

    const id = window.setInterval(() => {
      const next = secondsUntil(targetMs);
      setSecondsLeft(next);
      if (next === 0) window.clearInterval(id);
    }, 1000);

    return () => window.clearInterval(id);
  }, [targetMs]);

  return secondsLeft;
}
