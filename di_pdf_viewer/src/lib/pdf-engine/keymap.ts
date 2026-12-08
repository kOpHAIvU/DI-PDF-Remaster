import { ToolId } from './types';

/** Single-key tool shortcuts (spec 6.5, 11.2). Listed in the shortcuts dialog; extend both as tools ship. */
export const TOOL_KEYS: Record<string, ToolId> = {
  p: 'select',
  r: 'rectangle',
  o: 'ellipse',
  l: 'line',
  a: 'arrow',
  t: 'text',
};
