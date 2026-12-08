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
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
  Separator,
} from '@vulh/dsys';
import { useEffect, useState } from 'react';

import { useBreakpoint } from '~/hooks/useBreakpoint';
import { useTranslation } from '~/hooks/useTranslation';

import { FIT_MODE_OPTIONS } from './constants';
import { ViewerControlsProps } from './types';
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

/** Zoom and page bar floating over the bottom of the document (spec 6.1, 6.3). */
export function ViewerControls({
  zoomLevel,
  fitMode,
  onZoomChange,
  onFitModeChange,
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
    <div className="pointer-events-none absolute inset-x-2 bottom-2 z-10 flex justify-center">
      <Card className="pointer-events-auto max-w-full flex-row items-center gap-1 overflow-x-auto px-1 py-1 shadow-md sm:gap-2 sm:px-2">
        <IconButton icon={faMinus} label={t('viewer.zoomOut')} disabled={zoomLevel <= MIN_ZOOM} onClick={onZoomOut} />
        <Select
          // A fit mode, or a level outside the presets (pinch, wheel), shows the percentage as the placeholder.
          value={!fitMode && ZOOM_LEVELS.includes(zoomLevel) ? String(zoomLevel) : ''}
          onValueChange={(value) => {
            const fit = FIT_MODE_OPTIONS.find((option) => option.value === value);
            if (fit) onFitModeChange(fit.value);
            else onZoomChange(Number(value));
          }}
        >
          <SelectTrigger size="sm" className="w-20 sm:w-24" aria-label={t('viewer.zoomLevel')}>
            <SelectValue placeholder={`${zoomLevel}%`} />
          </SelectTrigger>
          <SelectContent>
            {FIT_MODE_OPTIONS.map(({ value, icon, labelKey }) => (
              <SelectItem key={value} value={value}>
                <Icon icon={icon} />
                {t(labelKey)}
              </SelectItem>
            ))}
            <SelectSeparator />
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
        <InputGroup className="h-8 w-auto">
          <InputGroupInput
            type="number"
            min={1}
            max={totalPages}
            value={pageDraft}
            onChange={(e) => setPageDraft(e.target.value)}
            onBlur={commitPage}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitPage();
            }}
            className="w-10 px-1 text-center sm:w-12"
            aria-label={t('viewer.currentPage')}
          />
          <InputGroupAddon align="inline-end">
            <InputGroupText className="whitespace-nowrap">/ {totalPages}</InputGroupText>
          </InputGroupAddon>
        </InputGroup>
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
