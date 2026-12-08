import { StatusToastProps } from './types';

/**
 * Places a dsys `Alert` in the bottom-right corner (full width on phones). The card background keeps the alert's
 * tinted colours from showing the page through.
 */
export function StatusToast({ children }: StatusToastProps) {
  return (
    <div className="fixed right-2 bottom-2 left-2 z-10000 rounded-lg bg-card shadow-lg sm:right-4 sm:bottom-4 sm:left-auto sm:w-80">
      {children}
    </div>
  );
}
