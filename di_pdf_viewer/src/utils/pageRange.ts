export interface PageRangeCheck {
  valid: boolean;
  /** Pages kept; null when they can't be counted yet. */
  pages: number | null;
}

/**
 * Checks a range like `1-3, 5, 8-` (1-based, ascending, no repeats; `8-` runs to the end) and counts the pages it
 * keeps. Empty: every page. Without `pageCount` (a stored file whose pages aren't known here) only the form is
 * checked and `pages` is null when it can't be counted. The server checks again against the real page count.
 */
const DIGITS = /^\d+$/;

export function checkPageRange(text: string, pageCount: number | null): PageRangeCheck {
  if (!text.trim()) return { valid: true, pages: pageCount };
  let last = 0;
  let pages: number | null = 0;
  for (const part of text.split(',')) {
    const [start, end, ...extra] = part.split('-').map((piece) => piece.trim());
    const isRange = end !== undefined;
    if (extra.length > 0 || !DIGITS.test(start) || (isRange && end !== '' && !DIGITS.test(end))) {
      return { valid: false, pages: null };
    }
    const from = Number(start);
    const openEnd = isRange && end === '';
    let to = from;
    if (isRange) to = end ? Number(end) : (pageCount ?? from);
    if (from < 1 || to < from || from <= last) return { valid: false, pages: null };
    if (pageCount !== null && to > pageCount) return { valid: false, pages: null };
    if (openEnd && pageCount === null) pages = null;
    if (pages !== null) pages += to - from + 1;
    last = to;
  }
  return { valid: true, pages };
}
