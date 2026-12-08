import { ReactNode } from 'react';

import type { AnnotationInfo, PdfEngine } from '~/lib/pdf-engine';

import { FitMode, MenuItem, MenuState, SaveStatusValue } from '../types';

export type ToolPanel = 'shape' | 'text';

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
}

export interface SaveStatusProps {
  status: SaveStatusValue;
  onRetry: () => void;
  className?: string;
}

export interface AnnotationToolbarProps {
  engine: PdfEngine;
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
