import {
  faFolder,
  faHighlighter,
  faMagnifyingGlass,
  faNoteSticky,
  faPen,
  faSignature,
  faStar,
  faTrashCan,
  faUserGroup,
} from '@fortawesome/free-solid-svg-icons';

import { PreviewTool } from '~/components/AuthPreview/types';
import { MARK_CLOSE, MARK_OPEN } from '~/constants/organize';

import { DemoTool, Feature, ShowcaseFile } from './types';

/** The guest home's demo (first-visit design spec 4): tools in toolbar order, and the one shown first. */
export const DEMO_TOOLS: DemoTool[] = [
  { id: 'highlight', icon: faHighlighter },
  { id: 'note', icon: faNoteSticky },
  { id: 'draw', icon: faPen },
  { id: 'sign', icon: faSignature },
];

export const DEFAULT_DEMO_TOOL: PreviewTool = 'note';

/** Feature tiles, in order. Each says where the feature lives in the app. */
export const FEATURES: Feature[] = [
  { key: 'annotate', icon: faHighlighter },
  { key: 'share', icon: faUserGroup },
  { key: 'search', icon: faMagnifyingGlass },
  { key: 'folders', icon: faFolder },
  { key: 'starred', icon: faStar },
  { key: 'trash', icon: faTrashCan },
];

/** Sample content for the search showcase, a picture of the palette. None of it is real data. */
export const SHOWCASE_QUERY = 'payment due';

export const SHOWCASE_FILES: ShowcaseFile[] = [
  { name: `${MARK_OPEN}Payment${MARK_CLOSE} schedule 2027.pdf`, location: { kind: 'mine', folder: 'Finance' } },
  { name: 'Service agreement Q3.pdf', location: { kind: 'shared', owner: 'Vu Le' }, page: 2 },
];

export const SHOWCASE_SNIPPET = `4.2 ${MARK_OPEN}Payment${MARK_CLOSE} is ${MARK_OPEN}due${MARK_CLOSE} within 15 days of the invoice date.`;
