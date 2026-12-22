import { PageText, TextStatus } from './search.types';

/**
 * Adds the pages the OCR worker recognised to those the PDF's own text layer gave. A page's own text wins. When any
 * recognised page is used the status is `ocr`: search results then say the text may contain mistakes.
 */
export function withOcrPages(
  extracted: { pages: PageText[]; status: TextStatus },
  ocrPages: PageText[],
): { pages: PageText[]; status: TextStatus } {
  const own = new Set(extracted.pages.map((page) => page.page));
  const added = ocrPages.filter((page) => !own.has(page.page) && page.text);
  if (added.length === 0) return extracted;
  const pages = [...extracted.pages, ...added.map(({ page, text }) => ({ page, text }))].sort(
    (a, b) => a.page - b.page,
  );
  return { pages, status: 'ocr' };
}
