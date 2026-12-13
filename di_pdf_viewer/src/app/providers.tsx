'use client';

import { Spinner, Toaster } from '@vulh/dsys';
import { ReactNode, useEffect, useState } from 'react';

import { AuthProvider } from '~/contexts/AuthContext';
import { ThemeProvider, useTheme } from '~/contexts/ThemeContext';
import { useNavigationTracker } from '~/hooks/useNavigationTracker';
import { initI18n } from '~/localization';
import { logAppVersion } from '~/utils/appVersion';

/**
 * Client-side app shell: theme, auth state, translations and the dsys toaster.
 * Pages render once the translations are loaded, so no raw i18n keys flash on screen.
 */
export function Providers({ children }: { children: ReactNode }) {
  const [i18nReady, setI18nReady] = useState(false);

  useEffect(() => {
    logAppVersion();
    void initI18n().finally(() => setI18nReady(true));
  }, []);

  return (
    <ThemeProvider>
      <AuthProvider>
        {i18nReady ? (
          children
        ) : (
          <div className="flex h-full items-center justify-center">
            <Spinner label="" size="xl" className="text-primary" />
          </div>
        )}
        <ThemedToaster />
        <NavigationTracker />
      </AuthProvider>
    </ThemeProvider>
  );
}

function ThemedToaster() {
  const { resolvedTheme } = useTheme();
  return <Toaster position="bottom-right" theme={resolvedTheme} />;
}

/** Lets "Back" in the viewer know whether the previous page is part of the app. */
function NavigationTracker() {
  useNavigationTracker();
  return null;
}
