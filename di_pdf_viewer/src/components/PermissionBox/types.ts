import { PdfData } from '~/services/types';

export interface PermissionBoxProps {
  pdfData: PdfData;
  onClose: () => void;
  /** Called after permissions were saved successfully (the viewer refreshes the file metadata). */
  onSaved: () => void;
}
