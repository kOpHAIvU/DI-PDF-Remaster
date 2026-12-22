/** True on macOS and iOS, where shortcuts use ⌘ instead of Ctrl. */
export const isApplePlatform = () =>
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);

export const modifierKeyLabel = () => (isApplePlatform() ? '⌘' : 'Ctrl');

export const hasModifierKey = (event: KeyboardEvent) => (isApplePlatform() ? event.metaKey : event.ctrlKey);

/** The event comes from a place where typing a letter means text, not a shortcut. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag !== 'INPUT') return false;
  const type = (target as HTMLInputElement).type;
  return !['button', 'checkbox', 'radio', 'range', 'submit', 'reset', 'color', 'file'].includes(type);
}
