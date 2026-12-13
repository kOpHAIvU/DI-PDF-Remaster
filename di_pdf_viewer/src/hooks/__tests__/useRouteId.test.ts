import { renderHook } from '@testing-library/react';
import { useParams, usePathname } from 'next/navigation';
import { describe, expect, it, vi } from 'vitest';

import { STATIC_ROUTE_ID } from '~/constants/routes';
import { useRouteId } from '~/hooks/useRouteId';

vi.mock('next/navigation', () => ({ useParams: vi.fn(), usePathname: vi.fn() }));

const at = (id: string, pathname: string) => {
  vi.mocked(useParams).mockReturnValue({ id });
  vi.mocked(usePathname).mockReturnValue(pathname);
  return renderHook(() => useRouteId()).result.current;
};

describe('useRouteId', () => {
  it('returns the route param on a server build', () => {
    expect(at('665f1c2e9b1d4a0012345678', '/file/665f1c2e9b1d4a0012345678')).toBe('665f1c2e9b1d4a0012345678');
  });

  it('reads the real id from the URL when the static export served the placeholder page', () => {
    expect(at(STATIC_ROUTE_ID, '/file/665f1c2e9b1d4a0012345678/')).toBe('665f1c2e9b1d4a0012345678');
    expect(at(STATIC_ROUTE_ID, '/files/665f1c2e9b1d4a00aaaaaaaa')).toBe('665f1c2e9b1d4a00aaaaaaaa');
  });
});
