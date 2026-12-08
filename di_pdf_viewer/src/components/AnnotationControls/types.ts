import { IconDefinition } from '@fortawesome/fontawesome-svg-core';

import { Swatch } from '~/utils/annotationColor';

export interface FontSelectsProps {
  fontFamily: string;
  /** Points. */
  fontSize: number;
  onFontFamilyChange: (fontFamily: string) => void;
  onFontSizeChange: (fontSize: number) => void;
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
  colors: Swatch[];
  selected: string | null;
  onSelect: (color: string | null) => void;
  /** Accessible name of the swatch group, e.g. "Fill". */
  label: string;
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
