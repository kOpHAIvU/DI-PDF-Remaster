import { useEffect, useRef } from 'react';

import { hasModifierKey, isTypingTarget } from '~/utils/keyboard';

interface ViewerShortcutHandlers {
  /** Ctrl / ⌘ S; omitted for View / Guest, who then get the browser's own "save page". */
  onSave?: () => void;
  /** "?" (Shift + /) outside text fields. */
  onShowShortcuts: () => void;
}

/**
 * App-level viewer keys (spec 6.2, 6.5): Ctrl+S saves now instead of saving the web page, "?" opens the shortcuts
 * dialog. Tool keys stay with the engine for now. Keys pressed inside WebViewer's own frame do not reach this page.
 */
export function useViewerShortcuts(handlers: ViewerShortcutHandlers) {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const { onSave, onShowShortcuts } = handlersRef.current;
      if (onSave && hasModifierKey(event) && !event.altKey && event.key.toLowerCase() === 's') {
        event.preventDefault();
        if (!event.repeat) onSave();
        return;
      }
      if (event.key === '?' && !event.ctrlKey && !event.metaKey && !event.altKey && !isTypingTarget(event.target)) {
        event.preventDefault();
        onShowShortcuts();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);
}
