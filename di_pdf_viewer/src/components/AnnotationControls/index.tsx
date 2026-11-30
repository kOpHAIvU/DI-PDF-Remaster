import { faBan, faGripLines, faTrashCan } from '@fortawesome/free-solid-svg-icons';
import { Badge, Button, cn, Icon, Separator, Slider, Tabs, TabsList, TabsTrigger, Text } from '@vulh/dsys';
import { ReactNode } from 'react';

import { useTranslation } from '~/hooks/useTranslation';
import { isSameColor, RgbaColor, toCssRgba } from '~/utils/annotationColor';

/** Building blocks shared by the Shape/Text toolbars (DropDown) and the selected-annotation popups (Popup). */

export function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <Text size="xs" weight="medium" className="mt-1">
      {children}
    </Text>
  );
}

interface SegmentedToggleProps<T extends string> {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}

export function SegmentedToggle<T extends string>({ value, options, onChange }: SegmentedToggleProps<T>) {
  return (
    <Tabs value={value} onValueChange={(next) => onChange(next as T)}>
      <TabsList className="w-full">
        {options.map((option) => (
          <TabsTrigger key={option.value} value={option.value} className="flex-1">
            {option.label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}

interface ColorSwatchesProps {
  colors: RgbaColor[];
  selected: RgbaColor;
  onSelect: (color: RgbaColor) => void;
}

export function ColorSwatches({ colors, selected, onSelect }: ColorSwatchesProps) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      {colors.map((color) => {
        const isSelected = isSameColor(selected, color);
        return (
          <Button
            key={toCssRgba(color)}
            variant="ghost"
            size="icon-sm"
            aria-label={toCssRgba(color)}
            aria-pressed={isSelected}
            className={cn('rounded-full', isSelected && 'ring-2 ring-primary')}
            onClick={() => onSelect(color)}
          >
            {color.A === 0 ? (
              <Icon icon={faBan} size="lg" className="text-muted-foreground" />
            ) : (
              <span style={{ backgroundColor: toCssRgba(color) }} className="size-5 rounded-full border" />
            )}
          </Button>
        );
      })}
    </div>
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
  label?: string;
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
