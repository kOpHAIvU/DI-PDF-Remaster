export type ToolPanel = 'shape' | 'text';

export interface ViewerControlsProps {
  zoomLevel: number;
  onZoomChange: (level: number) => void;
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
  isSaving: boolean;
  onBack: () => void;
  onSave: () => void;
  onDownload: () => void;
  onShare: () => void;
}
