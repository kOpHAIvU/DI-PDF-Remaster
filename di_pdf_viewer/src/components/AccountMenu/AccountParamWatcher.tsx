import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';

import { ACCOUNT_PARAM, ACCOUNT_PARAM_PASSWORD } from './constants';
import { AccountParamWatcherProps } from './types';

/**
 * Opens the change-password dialog when the URL says `?account=password`, then takes the param off so a reload or
 * Back doesn't open it again. Rendered inside `Suspense`, as `useSearchParams` needs.
 */
export function AccountParamWatcher({ onChangePassword }: AccountParamWatcherProps) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const wanted = params.get(ACCOUNT_PARAM) === ACCOUNT_PARAM_PASSWORD;

  useEffect(() => {
    if (!wanted) return;
    onChangePassword();
    const next = new URLSearchParams(params.toString());
    next.delete(ACCOUNT_PARAM);
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [wanted, onChangePassword, params, pathname, router]);

  return null;
}
