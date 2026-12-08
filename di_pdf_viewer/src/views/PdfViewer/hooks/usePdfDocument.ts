import { useCallback, useEffect, useState } from 'react';

import { ApiError } from '~/services/apiClient';
import { PDF_ERROR } from '~/services/constants';
import { pdfService } from '~/services/pdfService';
import { PdfData } from '~/services/types';
import { canEditDocument } from '~/utils/access';
import { deletePDF, getPDFWithAnnotations, savePDFWithAnnotations, updateXFDF } from '~/utils/indexedDB';
import { renderPdfThumbnail } from '~/utils/thumbnail';

export type PdfStatus = 'loading' | 'ready' | 'not-found' | 'no-permission';

/**
 * Loads file metadata + annotations from the API and the PDF bytes from IndexedDB,
 * downloading and caching the bytes only on the first visit.
 * The server's XFDF is the source of truth (collaborators may have saved since our last visit);
 * it is written back to IndexedDB so the cache stays in sync.
 */
/** Renders and sends the Dashboard preview of a file that has none. Never surfaces an error: it's cosmetic. */
async function backfillThumbnail(pdfId: string, blob: Blob) {
  try {
    const thumbnail = await renderPdfThumbnail(blob);
    if (thumbnail) await pdfService.uploadThumbnail(pdfId, thumbnail);
  } catch (error) {
    console.warn('Preview backfill failed:', error);
  }
}

export function usePdfDocument(pdfId: string | undefined, shared: string | null) {
  const [status, setStatus] = useState<PdfStatus>('loading');
  const [pdfData, setPdfData] = useState<PdfData | null>(null);
  const [file, setFile] = useState<{ blob: Blob; fileName: string } | null>(null);
  const [initialXfdf, setInitialXfdf] = useState('');

  useEffect(() => {
    if (!pdfId) return undefined;
    let cancelled = false;

    const load = async () => {
      try {
        const { pdf, xfdf } = await pdfService.getPdf(pdfId, shared);

        let stored = await getPDFWithAnnotations(pdfId);
        if (stored) {
          await updateXFDF(pdfId, xfdf);
        } else {
          const blob = await (await fetch(pdf.url)).blob();
          await savePDFWithAnnotations(pdf._id, blob, pdf.fileName, xfdf);
          stored = { id: pdf._id, file: blob, fileName: pdf.fileName, xfdf };
        }

        if (cancelled) return;
        setPdfData(pdf);
        setInitialXfdf(xfdf);
        setFile({ blob: stored.file, fileName: stored.fileName });
        setStatus('ready');

        // Files uploaded before previews existed get one the first time an Owner or Edit user opens them.
        if (!pdf.hasThumbnail && canEditDocument(pdf.access)) void backfillThumbnail(pdf._id, stored.file);
      } catch (error) {
        console.error('Error fetching PDF:', error);
        if (cancelled) return;
        if (error instanceof ApiError && error.message === PDF_ERROR.NOT_FOUND) {
          setStatus('not-found');
        } else {
          setStatus('no-permission');
          void deletePDF(pdfId);
        }
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [pdfId, shared]);

  /** Re-reads metadata only (sharing settings changed); the open document is untouched. */
  const refreshMetadata = useCallback(async () => {
    if (!pdfId) return;
    try {
      setPdfData((await pdfService.getPdf(pdfId, shared)).pdf);
    } catch (error) {
      console.error('Refresh PDF metadata error:', error);
    }
  }, [pdfId, shared]);

  return { status, pdfData, file, initialXfdf, refreshMetadata };
}
