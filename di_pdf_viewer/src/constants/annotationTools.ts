import { faCircle, faSquare } from '@fortawesome/free-regular-svg-icons';
import { faArrowRight, faDrawPolygon, faSlash, IconDefinition } from '@fortawesome/free-solid-svg-icons';

export const FREE_TEXT_TOOL = 'AnnotationCreateFreeText';
export const PAN_TOOL = 'Pan';

/** Shape tools offered in the Shape toolbar, with their Font Awesome icon and i18n label key. */
export const SHAPE_TOOLS: readonly { tool: string; icon: IconDefinition; labelKey: string; iconClass?: string }[] = [
  { tool: 'AnnotationCreateRectangle', icon: faSquare, labelKey: 'annotation.shapes.rectangle' },
  { tool: 'AnnotationCreateEllipse', icon: faCircle, labelKey: 'annotation.shapes.ellipse' },
  { tool: 'AnnotationCreatePolygon', icon: faDrawPolygon, labelKey: 'annotation.shapes.polygon' },
  { tool: 'AnnotationCreateLine', icon: faSlash, labelKey: 'annotation.shapes.line' },
  { tool: 'AnnotationCreateArrow', icon: faArrowRight, labelKey: 'annotation.shapes.arrow', iconClass: '-rotate-45' },
];
