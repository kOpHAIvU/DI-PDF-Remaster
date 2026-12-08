import type { ToolStyle } from '~/lib/pdf-engine';

/** Which fields the form shows: closed shapes, lines (and arrows, ink), or text boxes. */
export type StyleVariant = 'shape' | 'line' | 'text';

export type ShapeTab = 'fill' | 'stroke';

export interface StyleFormProps {
  variant: StyleVariant;
  style: Partial<ToolStyle>;
  onChange: (patch: Partial<ToolStyle>) => void;
  /** Shown as a Delete row at the end: the selected-annotation editor passes it, the toolbar doesn't. */
  onDelete?: () => void;
}
