import { faTrashCan } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';

import { useTranslation } from '~/hooks/useTranslation';
import { cn } from '~/lib/utils';
import { isSameColor, RgbaColor, toCssRgba } from '~/utils/annotationColor';

/** Building blocks shared by the Shape/Text toolbars (DropDown) and the selected-annotation popups (Popup). */

export function SectionLabel({ children }: { children: React.ReactNode }) {
  return <span className="text-[1.3rem] font-medium text-foreground">{children}</span>;
}

interface SegmentedToggleProps<T extends string> {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}

export function SegmentedToggle<T extends string>({ value, options, onChange }: SegmentedToggleProps<T>) {
  return (
    <div className="my-2.5 flex rounded-full bg-muted p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={cn(
            'flex-1 rounded-full py-1 text-center text-[1.2rem] font-medium transition-colors',
            value === option.value
              ? 'bg-background text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground',
          )}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function NoColorIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 22 22" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M20.4003 11C20.4002 8.61985 19.5138 6.44743 18.0554 4.79141L4.79092 18.0559C6.44694 19.5143 8.61936 20.4007 10.9995 20.4008C16.191 20.4008 20.4003 16.1915 20.4003 11ZM1.5999 11C1.5999 13.3796 2.48587 15.5515 3.94365 17.2074L17.2069 3.94414C15.551 2.48636 13.3791 1.60039 10.9995 1.60039C5.80834 1.6006 1.60011 5.80883 1.5999 11ZM21.6003 11C21.6003 16.8542 16.8537 21.6008 10.9995 21.6008C5.14547 21.6006 0.399902 16.8541 0.399902 11C0.400113 5.14609 5.1456 0.400602 10.9995 0.400391C16.8536 0.400391 21.6001 5.14596 21.6003 11Z"
        fill="#5A5A5A"
      />
    </svg>
  );
}

interface ColorSwatchesProps {
  colors: RgbaColor[];
  selected: RgbaColor;
  onSelect: (color: RgbaColor) => void;
}

export function ColorSwatches({ colors, selected, onSelect }: ColorSwatchesProps) {
  return (
    <div className="my-2.5 flex items-center gap-2">
      {colors.map((color) => (
        <button
          key={toCssRgba(color)}
          type="button"
          aria-label={toCssRgba(color)}
          className={cn(
            'flex cursor-pointer items-center justify-center rounded-full border-2 p-0.5 transition-colors',
            isSameColor(selected, color) ? 'border-primary' : 'border-transparent hover:border-border',
          )}
          onClick={() => onSelect(color)}
        >
          {color.A === 0 ? (
            <NoColorIcon />
          ) : (
            <span
              style={{ backgroundColor: toCssRgba(color) }}
              className="block h-[18px] w-[18px] rounded-full border border-border"
            />
          )}
        </button>
      ))}
    </div>
  );
}

function LineWidthIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M3 5.25C3 4.83579 3.33579 4.5 3.75 4.5H20.25C20.6642 4.5 21 4.83579 21 5.25C21 5.66421 20.6642 6 20.25 6H3.75C3.33579 6 3 5.66421 3 5.25ZM3 11C3 10.4477 3.44772 10 4 10H20C20.5523 10 21 10.4477 21 11C21 11.5523 20.5523 12 20 12H4C3.44772 12 3 11.5523 3 11ZM4.375 16.25C3.61561 16.25 3 16.8656 3 17.625C3 18.3844 3.61561 19 4.375 19H19.625C20.3844 19 21 18.3844 21 17.625C21 16.8656 20.3844 16.25 19.625 16.25H4.375Z"
        fill="#325167"
      />
    </svg>
  );
}

interface SliderRowProps {
  value: number;
  onChange: (value: number) => void;
  unit: string;
  min?: number;
  max?: number;
  /** Show the line-width icon in front of the slider (stroke / border width). */
  withWidthIcon?: boolean;
}

export function SliderRow({ value, onChange, unit, min = 0, max = 100, withWidthIcon }: SliderRowProps) {
  return (
    <div className="my-2.5 flex items-center gap-2">
      {withWidthIcon && <LineWidthIcon />}
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1 flex-1 cursor-pointer accent-primary"
      />
      <span className="w-12 rounded border border-border px-1 py-0.5 text-center text-[1.2rem] text-muted-foreground">
        {value} {unit}
      </span>
    </div>
  );
}

export function DeleteAnnotationButton({ onDelete }: { onDelete: () => void }) {
  const { t } = useTranslation();

  return (
    <button
      type="button"
      className="mt-2 flex w-full cursor-pointer items-center gap-2 border-t border-border pt-2 text-[1.3rem] font-medium text-destructive transition-colors hover:opacity-80"
      onClick={onDelete}
    >
      <FontAwesomeIcon icon={faTrashCan} />
      <span>{t('common.delete')}</span>
    </button>
  );
}
