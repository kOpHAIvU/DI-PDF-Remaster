import { AnnotationKind, ToolId } from './types';

/**
 * Our tool ids → the engine's. `eraser` is app logic (it deletes whole ink strokes), and the stamp tools are armed
 * with an image instead, so they map to the pointer.
 */
export const ENGINE_TOOL_IDS: Record<ToolId, string> = {
  select: 'pointer',
  highlight: 'highlight',
  underline: 'underline',
  strikeout: 'strikeout',
  squiggly: 'squiggly',
  pen: 'ink',
  highlighterPen: 'ink-highlight',
  eraser: 'pointer',
  rectangle: 'square',
  ellipse: 'circle',
  polygon: 'polygon',
  line: 'line',
  arrow: 'arrow',
  text: 'free-text',
  note: 'note',
  signature: 'pointer',
  stamp: 'pointer',
  imageStamp: 'pointer',
};

/** Engine annotation subtypes → our kinds. A line with an arrow head is told apart by its line endings. */
export const KIND_BY_SUBTYPE: Record<string, AnnotationKind> = {
  square: 'rectangle',
  circle: 'ellipse',
  polygon: 'polygon',
  line: 'line',
  'free-text': 'text',
  highlight: 'highlight',
  underline: 'underline',
  strikeout: 'strikeout',
  squiggly: 'squiggly',
  ink: 'ink',
  text: 'note',
  stamp: 'image',
};

/** The arrow tool is the line tool with an open arrow head at its end. */
export const ARROW_LINE_ENDINGS = { start: 'none', end: 'open-arrow' } as const;

/** Zoom limits, as fractions (spec: 50 % to 200 % from the zoom bar; pinch may go further). */
export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 4;

/** How far a duplicate lands from its source, in PDF points (spec 7.2). */
export const DUPLICATE_OFFSET = 10;

/** A text box made from the page menu ("Add text here"), as the Text tool's click makes it. */
export const TEXT_BOX_SIZE = { width: 180, height: 40 };

/** The format tag of an annotation bundle the engine imports. */
export const BUNDLE_FORMAT = 'embedpdf/annotations';
export const BUNDLE_VERSION = 1;
