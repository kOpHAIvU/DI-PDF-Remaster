import { cn } from '@vulh/dsys';

import { splitHighlight } from '~/utils/highlight';

import { HighlightedProps } from './types';

/**
 * Renders a search highlight: text nodes and `<mark>` elements only, never the string as HTML. Screen readers read
 * the plain text (`<mark>` isn't announced on its own).
 */
export function Highlighted({ value, className }: HighlightedProps) {
  return (
    <span className={className}>
      {splitHighlight(value).map((part, index) =>
        part.marked ? (
          <mark key={index} className={cn('rounded-sm bg-warning/25 px-0.5 text-foreground')}>
            {part.text}
          </mark>
        ) : (
          <span key={index}>{part.text}</span>
        ),
      )}
    </span>
  );
}
