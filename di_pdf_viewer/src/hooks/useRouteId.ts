import { useParams, usePathname } from 'next/navigation';

import { STATIC_ROUTE_ID } from '~/constants/routes';

/**
 * The `[id]` of the current route. The static export serves every id the page built for `STATIC_ROUTE_ID`, so there
 * `useParams` returns that placeholder: the real id is then the last segment of the URL.
 */
export function useRouteId(): string {
  const { id } = useParams<{ id: string }>();
  const pathname = usePathname();
  if (id !== STATIC_ROUTE_ID) return id;
  return decodeURIComponent(pathname.split('/').findLast(Boolean) ?? '');
}
