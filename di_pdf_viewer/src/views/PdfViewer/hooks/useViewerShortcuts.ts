import { useEffect, useRef } from 'react';

import { TOOL_KEYS, ToolId } from '~/lib/pdf-engine';
import { hasModifierKey, isTypingTarget } from '~/utils/keyboard';

import { ViewerShortcutHandlers } from '../types';

/**
 * Viewer keys (spec 6.2, 6.5): Ctrl/⌘ S saves now, "?" opens the shortcuts dialog, and for editors the tool letters,
 * undo / redo, Delete and Esc. Keys typed into a text field (a text box being edited included) are left alone.
 */
export function useViewerShortcuts(handlers: ViewerShortcutHandlers) {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const { onSave, onShowShortcuts, onTool, onUndo, onRedo, onDelete, onEscape, onToggleReview } =
        handlersRef.current;
      const clipboardKeys = {
        d: handlersRef.current.onDuplicate,
        c: handlersRef.current.onCopy,
        v: handlersRef.current.onPaste,
      };
      const key = event.key.toLowerCase();
      const mod = hasModifierKey(event) && !event.altKey;

      if (onSave && mod && key === 's') {
        event.preventDefault();
        if (!event.repeat) onSave();
        return;
      }
      if (isTypingTarget(event.target)) return;

      const clipboardKey = mod && !event.shiftKey ? clipboardKeys[key as keyof typeof clipboardKeys] : undefined;
      if (clipboardKey) {
        if (clipboardKey()) event.preventDefault();
      } else if (mod && onUndo && key === 'z' && !event.shiftKey) {
        event.preventDefault();
        onUndo();
      } else if (mod && onRedo && (key === 'y' || (key === 'z' && event.shiftKey))) {
        event.preventDefault();
        onRedo();
      } else if (event.key === '?' && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault();
        onShowShortcuts();
      } else if (onDelete && (event.key === 'Delete' || event.key === 'Backspace')) {
        event.preventDefault();
        onDelete();
      } else if (onEscape && event.key === 'Escape') {
        onEscape();
      } else if (onToggleReview && key === 'c' && !event.ctrlKey && !event.metaKey && !event.altKey) {
        onToggleReview();
      } else if (onTool && !event.ctrlKey && !event.metaKey && !event.altKey && key in TOOL_KEYS) {
        onTool(TOOL_KEYS[key] as ToolId);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);
}
