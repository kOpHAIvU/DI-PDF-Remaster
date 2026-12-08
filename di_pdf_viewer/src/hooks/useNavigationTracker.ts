'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

import { recordVisit } from '~/utils/navigationHistory';

/** Records each page of the app this tab visits (see `~/utils/navigationHistory`). Mount once, in the providers. */
export function useNavigationTracker() {
  const pathname = usePathname();
  useEffect(() => {
    if (pathname) recordVisit(pathname);
  }, [pathname]);
}
