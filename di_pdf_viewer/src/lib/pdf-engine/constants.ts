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

/** Ink strokes drawn within this long of each other join into one Ink annotation, one undo step (spec 11.5). */
export const INK_JOIN_MS = 1000;

/**
 * Built-in tool defaults the spec changes (11.4, 11.5): engine tool id and the fields it starts with. The pens group
 * strokes drawn in quick succession (known issue 14).
 */
export const TOOL_DEFAULTS = [
  { id: 'highlight', defaults: { color: '#ffeb3b', opacity: 1 } },
  { id: 'underline', defaults: { color: '#4285f4' } },
  { id: 'strikeout', defaults: { color: '#e53935' } },
  { id: 'squiggly', defaults: { color: '#e53935' } },
  { id: 'ink', defaults: { color: '#000000', strokeWidth: 3, opacity: 1 }, ink: { groupStrokesMs: INK_JOIN_MS } },
  {
    id: 'ink-highlight',
    defaults: { color: '#ffeb3b', strokeWidth: 12, opacity: 0.5 },
    ink: { groupStrokesMs: INK_JOIN_MS },
  },
  { id: 'note', defaults: { color: '#ffeb3b' } },
];

/** Subtypes whose text is the document's, under their quads (Copy text, the annotations list). */
export const TEXT_MARKUP_SUBTYPES: ReadonlySet<string> = new Set(['highlight', 'underline', 'strikeout', 'squiggly']);

/** A character index past any page's end: text reads clamp to the page. */
export const PAGE_END_INDEX = 1_000_000;

/** The engine's tool while an image is armed for placement. */
export const ARMED_IMAGE_TOOL = 'stamp';

/** A note's icon box, in PDF points (spec 11.6: a 24 px icon). */
export const NOTE_SIZE = { width: 24, height: 24 };

/** The format tag of an annotation bundle the engine imports. */
export const BUNDLE_FORMAT = 'embedpdf/annotations';
export const BUNDLE_VERSION = 1;
