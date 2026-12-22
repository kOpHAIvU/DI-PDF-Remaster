import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { ReactNode, RefObject } from 'react';

import type { AnnotationInfo, AnnotationKind } from '~/lib/pdf-engine';
import type { HistoryChange, HistoryEntry } from '~/services/types';

import type { AnnotationHistory } from '../../hooks/useAnnotationHistory';

export type KindGroup = 'note' | 'markup' | 'drawing' | 'shape' | 'text' | 'stamp';

export interface KindGroupInfo {
  id: KindGroup;
  icon: IconDefinition;
  labelKey: string;
  kinds: readonly AnnotationKind[];
}

export type ReviewTab = 'annotations' | 'history';

/** The Annotations tab's filters, kept for the session. `null` is "All types" / "Everyone". */
export interface AnnotationFilters {
  kind: KindGroup | null;
  author: string | null;
  query: string;
}

export interface PageGroup {
  page: number;
  items: AnnotationInfo[];
}

export interface ReviewPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tab: ReviewTab;
  onTabChange: (tab: ReviewTab) => void;
  /** Owner and Edit see History; viewers see the Annotations tab only. */
  showHistory: boolean;
  annotationCount: number;
  annotations: ReactNode;
  history?: ReactNode;
}

export interface AnnotationsTabProps {
  list: AnnotationListState;
  selectedIds: string[];
  canEdit: boolean;
  /** The header's Review button: Esc in the list returns focus there. */
  returnFocusRef: RefObject<HTMLElement | null>;
  onOpen: (annotation: AnnotationInfo) => void;
  onEditStyle: (id: string) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
}

export interface AnnotationRowProps {
  annotation: AnnotationInfo;
  excerpt: string | null;
  isNew: boolean;
  selected: boolean;
  canEdit: boolean;
  tabIndex: number;
  onOpen: () => void;
  onEditStyle: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onKeyDown: (event: React.KeyboardEvent<HTMLButtonElement>) => void;
}

export interface AnnotationFilterMenuProps {
  filters: AnnotationFilters;
  kindCounts: Record<KindGroup, number>;
  authors: string[];
  me: string | null;
  activeCount: number;
  onChange: (filters: AnnotationFilters) => void;
}

export interface AnnotationListState {
  /** Every annotation, page then top to bottom. */
  items: AnnotationInfo[];
  groups: PageGroup[];
  shownCount: number;
  /** Text to show for an annotation: its contents, or the document text under a markup. */
  excerpts: ReadonlyMap<string, string>;
  /** Collaborators' annotations that arrived since the panel opened. */
  newIds: ReadonlySet<string>;
  filters: AnnotationFilters;
  setFilters: (filters: AnnotationFilters) => void;
  clearFilters: () => void;
  activeFilterCount: number;
  kindCounts: Record<KindGroup, number>;
  authors: string[];
  me: string | null;
}

export interface HistoryTabProps {
  history: AnnotationHistory;
  previewId: string | null;
  busy: boolean;
  meId: string | null;
  /** Annotations on the document now: a deleted one not among them offers Restore. */
  liveIds: ReadonlySet<string>;
  onSelect: (entry: HistoryEntry) => void;
  onRestoreOne: (change: HistoryChange) => void;
}

export interface HistoryEntryItemProps {
  entry: HistoryEntry;
  current: boolean;
  expanded: boolean;
  busy: boolean;
  meId: string | null;
  liveIds: ReadonlySet<string>;
  onSelect: () => void;
  onRestoreOne: (change: HistoryChange) => void;
}

export interface HistoryDay {
  label: string;
  entries: HistoryEntry[];
}

export interface ChangeChip {
  key: string;
  label: string;
  tone: 'added' | 'removed' | 'changed';
  count: number;
}
