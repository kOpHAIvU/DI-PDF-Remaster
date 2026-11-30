import {
  faAngleLeft,
  faAngleRight,
  faAnglesLeft,
  faAnglesRight,
  faMinus,
  faPlus,
  IconDefinition,
} from '@fortawesome/free-solid-svg-icons';
import {
  Button,
  Card,
  Icon,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Separator,
  Text,
} from '@vulh/dsys';
import { useEffect, useState } from 'react';

import { useBreakpoint } from '~/hooks/useBreakpoint';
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
    <Button variant="ghost" size="icon-sm" onClick={onClick} disabled={disabled} aria-label={label}>
      <Icon icon={icon} size="sm" />
    </Button>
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
  // Phones keep prev/next only; first/last page jump from sm up.
  const { sm } = useBreakpoint();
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
      <Card className="z-10 max-w-full flex-row items-center gap-1 overflow-x-auto px-1 py-1 shadow-md sm:gap-2 sm:px-2">
        <IconButton icon={faMinus} label={t('viewer.zoomOut')} disabled={zoomLevel <= MIN_ZOOM} onClick={onZoomOut} />
        <Select
          // A zoom level outside the presets (e.g. after pinch/wheel) shows as the placeholder.
          value={ZOOM_LEVELS.includes(zoomLevel) ? String(zoomLevel) : ''}
          onValueChange={(value) => onZoomChange(Number(value))}
        >
          <SelectTrigger size="sm" className="w-20 sm:w-24" aria-label={t('viewer.zoomLevel')}>
            <SelectValue placeholder={`${zoomLevel}%`} />
          </SelectTrigger>
          <SelectContent>
            {ZOOM_LEVELS.map((level) => (
              <SelectItem key={level} value={String(level)}>
                {level}%
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <IconButton icon={faPlus} label={t('viewer.zoomIn')} disabled={zoomLevel >= MAX_ZOOM} onClick={onZoomIn} />

        <Separator orientation="vertical" className="h-6 sm:mx-1" />

        {sm && (
          <IconButton
            icon={faAnglesLeft}
            label={t('viewer.firstPage')}
            disabled={currentPage <= 1}
            onClick={() => onGoToPage(1)}
          />
        )}
        <IconButton
          icon={faAngleLeft}
          label={t('viewer.previousPage')}
          disabled={currentPage <= 1}
          onClick={() => onGoToPage(currentPage - 1)}
        />
        <div className="flex items-center gap-1.5">
          <Input
            type="number"
            min={1}
            max={totalPages}
            value={pageDraft}
            onChange={(e) => setPageDraft(e.target.value)}
            onBlur={commitPage}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitPage();
            }}
            className="h-8 w-12 px-1 text-center sm:w-14"
            aria-label={t('viewer.currentPage')}
          />
          <Text variant="muted" className="whitespace-nowrap">
            / {totalPages}
          </Text>
        </div>
        <IconButton
          icon={faAngleRight}
          label={t('viewer.nextPage')}
          disabled={currentPage >= totalPages}
          onClick={() => onGoToPage(currentPage + 1)}
        />
        {sm && (
          <IconButton
            icon={faAnglesRight}
            label={t('viewer.lastPage')}
            disabled={currentPage >= totalPages}
            onClick={() => onGoToPage(totalPages)}
          />
        )}
      </Card>
    </div>
  );
}
