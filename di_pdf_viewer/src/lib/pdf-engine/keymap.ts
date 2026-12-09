import { ToolId } from './types';

/**
 * Single-key tool shortcuts (spec 6.5, 11.2), following common PDF-editor conventions. Listed in the shortcuts
 * dialog; change both together. The highlighter pen and Polygon have no key.
 */
export const TOOL_KEYS: Record<string, ToolId> = {
  p: 'select',
  h: 'highlight',
  u: 'underline',
  k: 'strikeout',
  g: 'squiggly',
  f: 'pen',
  e: 'eraser',
  r: 'rectangle',
  o: 'ellipse',
  l: 'line',
  a: 'arrow',
  t: 'text',
  n: 'note',
  s: 'signature',
  q: 'stamp',
  i: 'imageStamp',
};
