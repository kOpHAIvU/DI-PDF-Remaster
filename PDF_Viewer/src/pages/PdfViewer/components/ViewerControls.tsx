import {
  faAngleLeft,
  faAngleRight,
  faAnglesLeft,
  faAnglesRight,
  faMinus,
  faPlus,
  IconDefinition,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useEffect, useState } from 'react';

import { useTranslation } from '~/hooks/useTranslation';

import { MAX_ZOOM, MIN_ZOOM, ZOOM_LEVELS } from '../hooks/usePdfZoom';

function IconButton({
  icon,
  label,
  disabled,
  onClick,
}: {
  icon: IconDefinition;
  label: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="flex h-7 w-7 items-center justify-center rounded-full transition-colors hover:bg-background disabled:opacity-40"
    >
      <FontAwesomeIcon icon={icon} className="h-3 w-3" />
    </button>
  );
}

interface ViewerControlsProps {
  zoomLevel: number;
  onZoomChange: (level: number) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  currentPage: number;
  totalPages: number;
  onGoToPage: (page: number) => void;
}

/** Floating zoom + page navigation bar under the document. */
export function ViewerControls({
  zoomLevel,
  onZoomChange,
  onZoomIn,
  onZoomOut,
  currentPage,
  totalPages,
  onGoToPage,
}: ViewerControlsProps) {
  const { t } = useTranslation();
  // Local draft so typing "12" does not jump to page 1 first.
  const [pageDraft, setPageDraft] = useState(String(currentPage));
  useEffect(() => setPageDraft(String(currentPage)), [currentPage]);

  const commitPage = () => {
    const page = Number(pageDraft);
    if (Number.isNaN(page)) setPageDraft(String(currentPage));
    else onGoToPage(page);
  };

  return (
    <div className="flex justify-center p-2">
      <div className="z-10 flex items-center justify-center gap-3 rounded-xl border border-border bg-card/90 px-4 py-1.5 shadow-md backdrop-blur">
        <div className="flex items-center gap-1.5 rounded-lg border border-border bg-muted/60 p-1">
          <IconButton icon={faMinus} label={t('viewer.zoomOut')} disabled={zoomLevel <= MIN_ZOOM} onClick={onZoomOut} />
          <select
            className="h-7 rounded border-0 bg-transparent px-1.5 text-[1.2rem] font-medium focus:outline-none"
            value={ZOOM_LEVELS.includes(zoomLevel) ? zoomLevel : ''}
            onChange={(e) => onZoomChange(Number(e.target.value))}
            aria-label={t('viewer.zoomLevel')}
          >
            {!ZOOM_LEVELS.includes(zoomLevel) && <option value="">{zoomLevel}%</option>}
            {ZOOM_LEVELS.map((level) => (
              <option key={level} value={level}>
                {level}%
              </option>
            ))}
          </select>
          <IconButton icon={faPlus} label={t('viewer.zoomIn')} disabled={zoomLevel >= MAX_ZOOM} onClick={onZoomIn} />
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-border bg-muted/60 p-1">
          <IconButton
            icon={faAnglesLeft}
            label={t('viewer.firstPage')}
            disabled={currentPage <= 1}
            onClick={() => onGoToPage(1)}
          />
          <IconButton
            icon={faAngleLeft}
            label={t('viewer.previousPage')}
            disabled={currentPage <= 1}
            onClick={() => onGoToPage(currentPage - 1)}
          />
          <div className="flex items-center gap-1 px-1">
            <input
              type="number"
              min={1}
              max={totalPages}
              value={pageDraft}
              onChange={(e) => setPageDraft(e.target.value)}
              onBlur={commitPage}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitPage();
              }}
              className="h-6 w-12 rounded border border-border bg-background text-center text-[1.2rem] focus:outline-none"
              aria-label={t('viewer.currentPage')}
            />
            <span className="text-[1.2rem] text-muted-foreground">/ {totalPages}</span>
          </div>
          <IconButton
            icon={faAngleRight}
            label={t('viewer.nextPage')}
            disabled={currentPage >= totalPages}
            onClick={() => onGoToPage(currentPage + 1)}
          />
          <IconButton
            icon={faAnglesRight}
            label={t('viewer.lastPage')}
            disabled={currentPage >= totalPages}
            onClick={() => onGoToPage(totalPages)}
          />
        </div>
      </div>
    </div>
  );
}
