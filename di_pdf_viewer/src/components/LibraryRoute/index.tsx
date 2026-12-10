'use client';

import { Spinner } from '@vulh/dsys';
import { Suspense } from 'react';

import { GuestDashboard } from '~/components/GuestDashboard';
import { useAuth } from '~/contexts/AuthContext';
import { useOptionalLibrary } from '~/contexts/LibraryContext';

import { LibraryRouteProps } from './types';

/**
 * Wraps the signed-in library pages (My documents, Shared, Starred, Trash, Search): signed-out visitors get the guest
 * page, and pages that read the URL's query wait inside a Suspense boundary.
 */
export function LibraryRoute({ children }: LibraryRouteProps) {
  const { isAuthenticated } = useAuth();
  const library = useOptionalLibrary();
  if (!isAuthenticated || !library) return <GuestDashboard />;
  return (
    <Suspense
      fallback={
        <div className="flex justify-center p-10">
          <Spinner />
        </div>
      }
    >
      {children}
    </Suspense>
  );
}
