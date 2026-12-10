import { EXTRACTION_TIMEOUT_MS, MAX_PAGE_CHARS, MAX_PAGES } from './search.constants';
import { PageText, TextStatus } from './search.types';

// The package's entry runs a self-test when loaded on its own; the library file doesn't.

const pdfParse = require('pdf-parse/lib/pdf-parse.js') as (
  data: Buffer,
  options: { max?: number; pagerender?: (page: PdfPage) => Promise<string> },
) => Promise<unknown>;

interface PdfPage {
  pageIndex: number;
  getTextContent: (options: {
    normalizeWhitespace: boolean;
    disableCombineTextItems: boolean;
  }) => Promise<{ items: { str: string }[] }>;
}

export const normalizeText = (text: string) => text.replace(/\s+/g, ' ').trim().slice(0, MAX_PAGE_CHARS);

/**
 * Text per page of a PDF (at most `MAX_PAGES` pages and `MAX_PAGE_CHARS` per page). A PDF without a text layer
 * (a scan) gives `empty`; one that can't be read in `EXTRACTION_TIMEOUT_MS` or at all gives `failed`.
 */
export async function extractPdfText(buffer: Buffer): Promise<{ pages: PageText[]; status: TextStatus }> {
  const pages: PageText[] = [];
  const parse = pdfParse(buffer, {
    max: MAX_PAGES,
    pagerender: async (page) => {
      const content = await page.getTextContent({ normalizeWhitespace: true, disableCombineTextItems: false });
      const text = normalizeText(content.items.map((item) => item.str).join(' '));
      if (text) pages.push({ page: page.pageIndex + 1, text });
      return text;
    },
  });

  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Text extraction timed out')), EXTRACTION_TIMEOUT_MS);
  });
  try {
    await Promise.race([parse, timeout]);
  } finally {
    clearTimeout(timer);
  }

  pages.sort((a, b) => a.page - b.page);
  return { pages, status: pages.length > 0 ? 'ok' : 'empty' };
}
