import { Core, WebViewerInstance } from '@pdftron/webviewer';

export type StyleTab = 'fill' | 'stroke';

/** Style props shared by rectangle / ellipse / polygon / line annotations. */
export type ShapeAnnotation = Core.Annotations.Annotation & {
  StrokeThickness: number;
  FillColor: Core.Annotations.Color;
  StrokeColor: Core.Annotations.Color;
  Opacity: number;
};

export interface ShapePopProps {
  instance: WebViewerInstance | null;
  selectedAnnot: ShapeAnnotation;
}
