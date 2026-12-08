import type { AnnotationKind, ToolId, ToolStyle } from '~/lib/pdf-engine';

import { StyleVariant } from './types';

/** What the form falls back to for a field the engine hasn't reported. Text boxes start fully opaque (spec 10). */
export const STYLE_FALLBACK: ToolStyle = {
  color: '#e53935',
  fill: null,
  strokeWidth: 2,
  opacity: 1,
  fontFamily: 'helvetica',
  fontSize: 12,
  fontColor: '#000000',
};

export const STYLE_VARIANT_BY_KIND: Partial<Record<AnnotationKind, StyleVariant>> = {
  rectangle: 'shape',
  ellipse: 'shape',
  polygon: 'shape',
  line: 'line',
  arrow: 'line',
  ink: 'line',
  text: 'text',
};

export const STYLE_VARIANT_BY_TOOL: Partial<Record<ToolId, StyleVariant>> = {
  rectangle: 'shape',
  ellipse: 'shape',
  polygon: 'shape',
  line: 'line',
  arrow: 'line',
  pen: 'line',
  text: 'text',
};

export const MAX_STROKE_WIDTH = 20;
