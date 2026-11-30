import { WebViewerInstance, Core } from '@pdftron/webviewer';

export type FrameTab = 'fill' | 'border';

export interface TextPopProps {
  instance: WebViewerInstance | null;
  selectedAnnot: Core.Annotations.FreeTextAnnotation;
}
