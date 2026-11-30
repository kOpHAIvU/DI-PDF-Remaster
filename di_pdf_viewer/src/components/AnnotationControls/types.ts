import { RgbaColor } from '~/utils/annotationColor';

export interface FontSelectsProps {
  fontFamily: string;
  fontSize: string;
  onFontFamilyChange: (fontFamily: string) => void;
  onFontSizeChange: (fontSize: string) => void;
}

export interface SegmentedToggleProps<T extends string> {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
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
