import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * A boolean that turns itself off after `durationMs`, for toast-style popups
 * (upload warning/success, permission saved/failed, download error).
 * `show(onHidden?)` runs `onHidden` when the timer elapses.
 */
export function useTimedFlag(durationMs: number) {
  const [visible, setVisible] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const hide = useCallback(() => {
    clearTimeout(timer.current);
    setVisible(false);
  }, []);

  const show = useCallback(
    (onHidden?: () => void) => {
      clearTimeout(timer.current);
      setVisible(true);
      timer.current = setTimeout(() => {
        setVisible(false);
        onHidden?.();
      }, durationMs);
    },
    [durationMs],
  );

  useEffect(() => () => clearTimeout(timer.current), []);

  return { visible, show, hide };
}
