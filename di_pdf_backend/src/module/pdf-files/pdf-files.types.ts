/** Files Multer gives `POST /pdf-files/upload` (`PDF_UPLOAD_FIELDS`). */
export interface PdfUploadFiles {
  file?: Express.Multer.File[];
  thumbnail?: Express.Multer.File[];
}
