import { RefObject, useEffect, useRef } from 'react';

/** Calls `onReachEnd` when the sentinel element scrolls into view. */
export function useInfiniteScroll(sentinelRef: RefObject<Element | null>, onReachEnd: () => void, enabled = true) {
  const callback = useRef(onReachEnd);
  callback.current = onReachEnd;

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || !enabled) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) callback.current();
      },
      { threshold: 1 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [sentinelRef, enabled]);
}
