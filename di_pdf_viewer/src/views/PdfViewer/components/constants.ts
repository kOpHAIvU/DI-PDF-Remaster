import { faCircle, faSquare } from '@fortawesome/free-regular-svg-icons';
import {
  faArrowPointer,
  faArrowRight,
  faArrowsLeftRight,
  faDrawPolygon,
  faEraser,
  faExpand,
  faHighlighter,
  faNoteSticky,
  faPen,
  faShapes,
  faSignature,
  faSlash,
  faStamp,
  faStrikethrough,
  faTextHeight,
  faUnderline,
  faWaveSquare,
  IconDefinition,
} from '@fortawesome/free-solid-svg-icons';

import type { ToolId } from '~/lib/pdf-engine';

import { FitMode } from '../types';
import { RailGroup, RailItem } from './types';

/** Fit items at the top of the zoom menu (spec 6.3). */
export const FIT_MODE_OPTIONS: readonly { value: FitMode; icon: typeof faExpand; labelKey: string }[] = [
  { value: 'fitWidth', icon: faArrowsLeftRight, labelKey: 'viewer.fitWidth' },
  { value: 'fitPage', icon: faExpand, labelKey: 'viewer.fitPage' },
];

/** Keyboard shortcut shown in the "Save now" tooltip, after the Ctrl / ⌘ label. */
export const SAVE_SHORTCUT_KEY = 'S';

/** Shape tools offered in the Shape panel, with their Font Awesome icon and i18n label key. */
export const SHAPE_TOOLS: readonly { tool: ToolId; icon: IconDefinition; labelKey: string; iconClass?: string }[] = [
  { tool: 'rectangle', icon: faSquare, labelKey: 'annotation.shapes.rectangle' },
  { tool: 'ellipse', icon: faCircle, labelKey: 'annotation.shapes.ellipse' },
  { tool: 'polygon', icon: faDrawPolygon, labelKey: 'annotation.shapes.polygon' },
  { tool: 'line', icon: faSlash, labelKey: 'annotation.shapes.line' },
  { tool: 'arrow', icon: faArrowRight, labelKey: 'annotation.shapes.arrow', iconClass: '-rotate-45' },
];

/** Markup tools in the Highlight panel (spec 11.4). */
export const MARKUP_TOOLS: readonly { tool: ToolId; icon: IconDefinition; labelKey: string }[] = [
  { tool: 'highlight', icon: faHighlighter, labelKey: 'shortcuts.items.highlight' },
  { tool: 'underline', icon: faUnderline, labelKey: 'shortcuts.items.underline' },
  { tool: 'strikeout', icon: faStrikethrough, labelKey: 'shortcuts.items.strikeout' },
  { tool: 'squiggly', icon: faWaveSquare, labelKey: 'shortcuts.items.squiggly' },
];

/** Pens in the Draw panel (spec 11.5). */
export const DRAW_TOOLS: readonly { tool: ToolId; icon: IconDefinition; labelKey: string }[] = [
  { tool: 'pen', icon: faPen, labelKey: 'annotation.pens.pen' },
  { tool: 'highlighterPen', icon: faHighlighter, labelKey: 'annotation.pens.highlighter' },
  { tool: 'eraser', icon: faEraser, labelKey: 'annotation.pens.eraser' },
];

/**
 * The tool rail (spec 11.2), in its three groups. Each item covers some tools: choosing the item picks `tool`, and
 * it shows as active while any of `tools` is on. `key` is the shortcut shown in its tooltip.
 */
export const RAIL_GROUPS: readonly (readonly RailGroup[])[] = [
  [
    {
      id: 'select',
      icon: faArrowPointer,
      labelKey: 'shortcuts.items.select',
      key: 'P',
      tool: 'select',
      tools: ['select'],
    },
  ],
  [
    {
      id: 'highlight',
      icon: faHighlighter,
      labelKey: 'shortcuts.items.highlight',
      key: 'H',
      tool: 'highlight',
      tools: MARKUP_TOOLS.map((item) => item.tool),
    },
    {
      id: 'draw',
      icon: faPen,
      labelKey: 'annotation.draw',
      key: 'F',
      tool: 'pen',
      tools: DRAW_TOOLS.map((item) => item.tool),
    },
    {
      id: 'shape',
      icon: faShapes,
      labelKey: 'annotation.shape',
      key: 'R',
      tool: 'rectangle',
      tools: SHAPE_TOOLS.map((item) => item.tool),
    },
    { id: 'text', icon: faTextHeight, labelKey: 'shortcuts.items.text', key: 'T', tool: 'text', tools: ['text'] },
  ],
  [
    { id: 'note', icon: faNoteSticky, labelKey: 'shortcuts.items.note', key: 'N', tool: 'note', tools: ['note'] },
    {
      id: 'sign',
      icon: faSignature,
      labelKey: 'shortcuts.items.signature',
      key: 'S',
      tool: 'signature',
      tools: ['signature'],
    },
    {
      id: 'stamp',
      icon: faStamp,
      labelKey: 'shortcuts.items.stamp',
      key: 'Q',
      tool: 'stamp',
      tools: ['stamp', 'imageStamp'],
    },
  ],
];

export const RAIL_ITEMS = RAIL_GROUPS.flat();

/** The rail's last group (plan 4.1): undo and redo, with the key shown after Ctrl / ⌘. */
export const HISTORY_BUTTONS = [
  { id: 'undo', labelKey: 'viewer.undo', key: 'Z' },
  { id: 'redo', labelKey: 'viewer.redo', key: 'Y' },
] as const;

/** Rail items without an options panel. */
export const NO_PANEL: ReadonlySet<RailItem> = new Set<RailItem>(['select', 'note']);

/** The pill's step while a picture follows the pointer. */
export const PLACE_HINT_KEYS: Partial<Record<ToolId, string>> = {
  signature: 'viewer.tools.hintPlace',
  stamp: 'viewer.tools.hintStamp',
  imageStamp: 'viewer.tools.hintStamp',
};

/** The status pill's next step for each tool (spec 11.2); tools waiting for nothing have none. */
export const TOOL_HINT_KEYS: Partial<Record<ToolId, string>> = {
  highlight: 'viewer.tools.hintHighlight',
  underline: 'viewer.tools.hintHighlight',
  strikeout: 'viewer.tools.hintHighlight',
  squiggly: 'viewer.tools.hintHighlight',
  pen: 'viewer.tools.hintDraw',
  highlighterPen: 'viewer.tools.hintDraw',
  eraser: 'viewer.tools.hintErase',
  rectangle: 'viewer.tools.hintShape',
  ellipse: 'viewer.tools.hintShape',
  polygon: 'viewer.tools.hintShape',
  line: 'viewer.tools.hintShape',
  arrow: 'viewer.tools.hintShape',
  text: 'viewer.tools.hintText',
  note: 'viewer.tools.hintNote',
  signature: 'viewer.tools.hintPick',
  stamp: 'viewer.tools.hintPick',
  imageStamp: 'viewer.tools.hintPick',
};
