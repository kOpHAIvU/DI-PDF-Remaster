import { faHighlighter, faNoteSticky, faPen, faShapes, faStamp, faTextHeight } from '@fortawesome/free-solid-svg-icons';

import type { AnnotationKind } from '~/lib/pdf-engine';

import { AnnotationFilters, KindGroup, KindGroupInfo } from './types';

/** The Type filter's groups, in menu order (plan 5.3, 5.4). */
export const KIND_GROUPS: readonly KindGroupInfo[] = [
  {
    id: 'markup',
    icon: faHighlighter,
    labelKey: 'viewer.annotationsPanel.kinds.markup',
    kinds: ['highlight', 'underline', 'strikeout', 'squiggly'],
  },
  { id: 'note', icon: faNoteSticky, labelKey: 'viewer.annotationsPanel.kinds.note', kinds: ['note'] },
  {
    id: 'shape',
    icon: faShapes,
    labelKey: 'viewer.annotationsPanel.kinds.shape',
    kinds: ['rectangle', 'ellipse', 'polygon', 'line', 'arrow'],
  },
  { id: 'drawing', icon: faPen, labelKey: 'viewer.annotationsPanel.kinds.drawing', kinds: ['ink'] },
  { id: 'text', icon: faTextHeight, labelKey: 'viewer.annotationsPanel.kinds.text', kinds: ['text'] },
  { id: 'stamp', icon: faStamp, labelKey: 'viewer.annotationsPanel.kinds.stamp', kinds: ['image'] },
];

export const KIND_GROUP_BY_KIND: Partial<Record<AnnotationKind, KindGroup>> = Object.fromEntries(
  KIND_GROUPS.flatMap((group) => group.kinds.map((kind) => [kind, group.id])),
);

/** One annotation's own name in a row's meta line ("Highlight · Gia Bao · 2 h ago"). */
export const KIND_LABEL_KEYS: Record<AnnotationKind, string> = {
  rectangle: 'annotation.shapes.rectangle',
  ellipse: 'annotation.shapes.ellipse',
  polygon: 'annotation.shapes.polygon',
  line: 'annotation.shapes.line',
  arrow: 'annotation.shapes.arrow',
  text: 'shortcuts.items.text',
  highlight: 'shortcuts.items.highlight',
  underline: 'shortcuts.items.underline',
  strikeout: 'shortcuts.items.strikeout',
  squiggly: 'shortcuts.items.squiggly',
  ink: 'viewer.annotationsPanel.kindNames.ink',
  note: 'shortcuts.items.note',
  image: 'viewer.annotationsPanel.kindNames.image',
  other: 'viewer.annotationsPanel.kindNames.other',
};

export const NO_FILTERS: AnnotationFilters = { kind: null, author: null, query: '' };

/** Remote batches can bring many rows: the list re-reads at most this often. */
export const LIST_REFRESH_MS = 150;

/** Longest excerpt a row shows (plan 5.2). */
export const EXCERPT_MAX_CHARS = 140;

/** The docked panel's width (plan 5.4). */
export const REVIEW_PANEL_WIDTH_PX = 360;

/** Radio values of the filter menu for "All types" / "Everyone". */
export const ALL_FILTER = '__all__';

/** Underlined tabs (plan 5.4: the active tab 14/600 with a 2 px primary underline), not the boxed default. */
export const TAB_LIST_CLASS = 'h-10 w-full justify-start gap-4 rounded-none border-b bg-transparent p-0 px-3';
export const TAB_TRIGGER_CLASS =
  'h-full flex-none rounded-none border-0 border-b-2 border-transparent px-0 font-normal text-muted-foreground shadow-none data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:font-semibold data-[state=active]:text-foreground data-[state=active]:shadow-none dark:data-[state=active]:bg-transparent';

/** Chip tone per change type (plan 7.5: "+ highlight" in success, "− note" in destructive tints). */
export const CHANGE_TONE = { create: 'added', restore: 'added', update: 'changed', delete: 'removed' } as const;

export const CHIP_SIGN = { added: '+', removed: '−', changed: '•' } as const;

export const CHIP_CLASS = {
  added: 'bg-success/10 text-success',
  removed: 'bg-destructive/10 text-destructive',
  changed: 'bg-muted text-muted-foreground',
} as const;

/** "Added highlight on page 2", by change type. */
export const CHANGE_LABEL_KEYS = {
  create: 'viewer.history.change.created',
  update: 'viewer.history.change.updated',
  delete: 'viewer.history.change.deleted',
  restore: 'viewer.history.change.restored',
} as const;

export const MS_PER_DAY = 86_400_000;
