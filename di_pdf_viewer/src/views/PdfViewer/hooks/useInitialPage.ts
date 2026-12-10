import { useEffect, useRef } from 'react';

import type { PdfEngine } from '~/lib/pdf-engine';

import { INITIAL_PAGE_RETRY_MS, INITIAL_PAGE_TRIES } from '../constants';

/**
 * Opens the file where a search result pointed (`?page=N&q=…`): goes to page N, then highlights every match of `q`
 * and reveals the one on that page. Esc clears the highlights. The page count can still be 0 right after `onReady`,
 * so it tries again a few times before giving up.
 */
export function useInitialPage(
  engine: PdfEngine | null,
  page: number | null,
  query: string | null,
  goToPage: (page: number) => void,
) {
  const done = useRef(false);

  useEffect(() => {
    if (!engine || done.current || (!page && !query)) return undefined;
    let tries = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const attempt = () => {
      if (engine.pages.count() > 0) {
        done.current = true;
        if (page) goToPage(page);
        if (query) engine.find(query, page ?? undefined).catch((error: unknown) => console.warn('Find failed:', error));
        return;
      }
      tries += 1;
      if (tries < INITIAL_PAGE_TRIES) timer = setTimeout(attempt, INITIAL_PAGE_RETRY_MS);
    };
    attempt();
    return () => clearTimeout(timer);
  }, [engine, page, query, goToPage]);

  useEffect(() => {
    if (!engine || !query) return undefined;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') engine.clearFind();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [engine, query]);
}
