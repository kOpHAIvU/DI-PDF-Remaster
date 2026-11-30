import { IconDefinition } from '@fortawesome/fontawesome-svg-core';

import { RgbaColor } from '~/utils/annotationColor';

export interface FontSelectsProps {
  fontFamily: string;
  fontSize: string;
  onFontFamilyChange: (fontFamily: string) => void;
  onFontSizeChange: (fontSize: string) => void;
}

export interface SegmentedToggleOption<T extends string> {
  value: T;
  /** Visible text; for icon-only options pass `ariaLabel` instead. */
  label?: string;
  ariaLabel?: string;
  icon?: IconDefinition;
  iconClassName?: string;
}

export interface SegmentedToggleProps<T extends string> {
  value: T;
  options: SegmentedToggleOption<T>[];
  onChange: (value: T) => void;
  /** Accessible name for the whole group. */
  label?: string;
}

export interface ColorSwatchesProps {
  colors: RgbaColor[];
  selected: RgbaColor;
  onSelect: (color: RgbaColor) => void;
}

export interface SliderRowProps {
  value: number;
  onChange: (value: number) => void;
  unit: string;
  min?: number;
  max?: number;
  /** Show the line-width icon in front of the slider (stroke / border width). */
  withWidthIcon?: boolean;
  label?: string;
}
