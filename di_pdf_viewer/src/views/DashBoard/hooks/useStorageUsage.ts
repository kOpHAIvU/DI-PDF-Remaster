import { useCallback, useEffect, useState } from 'react';

import { StorageUsage } from '~/services/types';
import { userService } from '~/services/userService';

/** The signed-in user's upload quota. `reload` re-reads it (after an upload). */
export function useStorageUsage(enabled: boolean) {
  const [usage, setUsage] = useState<StorageUsage | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;
    userService
      .getStorageUsage()
      .then((result) => {
        if (!cancelled) setUsage(result);
      })
      .catch((error: unknown) => console.error('Get storage usage error:', error));
    return () => {
      cancelled = true;
    };
  }, [enabled, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  return { usage, reload };
}
