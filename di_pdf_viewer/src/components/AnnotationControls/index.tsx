import { faBan, faGripLines, faTrashCan } from '@fortawesome/free-solid-svg-icons';
import { Badge, Button, cn, Icon, Separator, Slider, Text, ToggleGroup, ToggleGroupItem } from '@vulh/dsys';
import { ReactNode } from 'react';

import { useTranslation } from '~/hooks/useTranslation';
import { isSameColor } from '~/utils/annotationColor';

import { ColorSwatchesProps, SegmentedToggleProps, SliderRowProps } from './types';

/** Building blocks shared by the Shape/Text toolbars (DropDown) and the selected-annotation popups (Popup). */

export function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <Text size="xs" weight="medium" className="mt-1">
      {children}
    </Text>
  );
}

/** Exactly one option is always selected: clicking the active item does not clear it. */
export function SegmentedToggle<T extends string>({ value, options, onChange, label }: SegmentedToggleProps<T>) {
  return (
    <ToggleGroup
      type="single"
      variant="outline"
      size="sm"
      className="w-full"
      aria-label={label}
      value={value}
      onValueChange={(next) => next && onChange(next as T)}
    >
      {options.map((option) => (
        <ToggleGroupItem key={option.value} value={option.value} aria-label={option.ariaLabel}>
          {option.icon && <Icon icon={option.icon} className={option.iconClassName} />}
          {option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

export function ColorSwatches({ colors, selected, onSelect, label }: ColorSwatchesProps) {
  const { t } = useTranslation();

  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-1">
      {colors.map((color) => {
        const isSelected = isSameColor(selected, color.value);
        return (
          <Button
            key={color.labelKey}
            variant="ghost"
            size="icon-sm"
            aria-label={t(color.labelKey)}
            aria-pressed={isSelected}
            className={cn('rounded-full', isSelected && 'ring-2 ring-primary')}
            onClick={() => onSelect(color.value)}
          >
            {color.value === null ? (
              <Icon icon={faBan} size="lg" className="text-muted-foreground" />
            ) : (
              <span style={{ backgroundColor: color.value }} className="size-5 rounded-full border" />
            )}
          </Button>
        );
      })}
    </div>
  );
}

export function SliderRow({ value, onChange, unit, min = 0, max = 100, withWidthIcon, label }: SliderRowProps) {
  return (
    <div className="flex items-center gap-3 py-1">
      {withWidthIcon && <Icon icon={faGripLines} className="text-muted-foreground" />}
      <Slider
        value={[value]}
        min={min}
        max={max}
        aria-label={label}
        onValueChange={([next]) => onChange(next)}
        className="flex-1"
      />
      <Badge variant="outline" className="w-14 justify-center tabular-nums">
        {value} {unit}
      </Badge>
    </div>
  );
}

export function DeleteAnnotationButton({ onDelete }: { onDelete: () => void }) {
  const { t } = useTranslation();

  return (
    <>
      <Separator className="mt-1" />
      <Button
        variant="ghost"
        size="sm"
        className="justify-start text-destructive hover:bg-destructive/10 hover:text-destructive"
        onClick={onDelete}
      >
        <Icon icon={faTrashCan} />
        {t('common.delete')}
      </Button>
    </>
  );
}
