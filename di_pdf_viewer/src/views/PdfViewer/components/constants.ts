import { faCircle, faSquare } from '@fortawesome/free-regular-svg-icons';
import {
  faArrowRight,
  faArrowsLeftRight,
  faDrawPolygon,
  faExpand,
  faSlash,
  IconDefinition,
} from '@fortawesome/free-solid-svg-icons';

import type { ToolId } from '~/lib/pdf-engine';

import { FitMode } from '../types';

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
