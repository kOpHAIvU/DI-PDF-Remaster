import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { ReactNode, RefObject } from 'react';

import type { AnnotationInfo, PdfEngine, Point, ToolId } from '~/lib/pdf-engine';
import type { FilePerson, HistoryEntry } from '~/services/types';

import { FitMode, MenuItem, MenuState, SaveStatusValue } from '../types';

/** One button of the tool rail. */
export type RailItem = 'select' | 'highlight' | 'draw' | 'shape' | 'text' | 'note' | 'sign' | 'stamp';

export interface RailGroup {
  id: RailItem;
  icon: IconDefinition;
  labelKey: string;
  key: string;
  tool: ToolId;
  tools: readonly ToolId[];
}

/** Where a signature or picture goes when placed from the page menu rather than with the pointer. */
export interface PlaceTarget {
  page: number;
  point: Point;
}

export interface ToolRailProps {
  engine: PdfEngine;
  signatures: string[];
  /** The signed-in user's name, written on the date stamp. */
  authorName: string;
  /** Another floating surface (menu, style editor, note) is open: the panel hides (spec 11.2, principle 2). */
  suppressed: boolean;
  /** A panel opened: the page closes menus and the style editor. */
  onPanelOpen: () => void;
  onAddSignature: () => void;
  onRemoveSignature: (index: number) => void;
}

export interface ToolStatusPillProps {
  tool: ToolId;
  /** A picture is armed and follows the pointer. */
  placing: boolean;
  /** A text markup tool is on and the page under the pointer has no text (known issue 14). */
  noText?: boolean;
}

export interface ToolPanelProps {
  engine: PdfEngine;
  tool: ToolId;
}

export interface StampPanelProps extends ToolPanelProps {
  authorName: string;
}

export interface SignPanelProps {
  engine: PdfEngine;
  signatures: string[];
  onAdd: () => void;
  onRemove: (index: number) => void;
}

export interface NotePopoverProps {
  engine: PdfEngine;
  note: AnnotationInfo;
  readOnly: boolean;
  authorName: string;
  /** The file, for the @mention picker; omitted when the reader isn't signed in. */
  pdfId?: string;
  onClose: () => void;
}

export interface MentionTextareaProps {
  value: string;
  onChange: (value: string) => void;
  /** People who can open the file; the picker shows while "@name" is typed. */
  people: FilePerson[];
  label: string;
  placeholder: string;
  /** Told when the list opens or closes, so Esc closes the list and not the note. */
  onPickerOpenChange?: (open: boolean) => void;
}

export type SignatureTab = 'draw' | 'type' | 'upload';

export interface SignaturePadProps {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  ink: string;
  onDrawn: (drawn: boolean) => void;
}

export interface SignatureDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The drawn, typed or uploaded signature as a PNG data URL, and whether to keep it. */
  onPlace: (dataUrl: string, save: boolean) => void;
}

export interface ViewerControlsProps {
  zoomLevel: number;
  fitMode: FitMode | null;
  onZoomChange: (level: number) => void;
  onFitModeChange: (mode: FitMode) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  currentPage: number;
  totalPages: number;
  onGoToPage: (page: number) => void;
}

export interface ViewerHeaderProps {
  fileName: string;
  canEdit: boolean;
  canShare: boolean;
  /** Owner / Edit: the save status line (spec 9.1). */
  saveStatus: SaveStatusValue;
  /** View / Guest: "Owned by {{name}}" under the file name; empty while loading. */
  ownerName: string;
  onBack: () => void;
  onSave: () => void;
  onDownload: () => void;
  onShare: () => void;
  /** Right end of the header: the account menu, or Sign in for signed-out guests. */
  account: ReactNode;
  /** Signed in: the viewer sits in the library shell, and the header gets the sidebar toggle. */
  withSidebar?: boolean;
  reviewOpen: boolean;
  onToggleReview: () => void;
  /** Focus returns here from the Review panel's list (Esc). */
  reviewButtonRef: RefObject<HTMLButtonElement | null>;
  /** A History version is previewed: its bar holds the one filled button, so Share drops to outline (plan 5.4). */
  previewing?: boolean;
}

export interface SaveStatusProps {
  status: SaveStatusValue;
  onRetry: () => void;
  className?: string;
}

export interface SelectionEditorProps {
  engine: PdfEngine;
  annotation: AnnotationInfo;
  /** Closes and deselects. */
  onClose: () => void;
  /** Deletes with the Undo toast. */
  onDelete: () => void;
}

export interface ViewerMenuProps {
  menu: MenuState;
  items: MenuItem[];
  onClose: () => void;
}

export interface PreviewBarProps {
  entry: HistoryEntry;
  /** "You" or the person who saved it. */
  savedBy: string;
  busy: boolean;
  onBack: () => void;
  onRestore: () => void;
}

export interface PreviewOutlinesProps {
  engine: PdfEngine;
  /** Annotations the previewed entry added or changed. */
  ids: string[];
}
