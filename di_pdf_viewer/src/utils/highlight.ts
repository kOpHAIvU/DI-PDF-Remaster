import { MARK_CLOSE, MARK_OPEN } from '~/constants/organize';

export interface HighlightPart {
  text: string;
  marked: boolean;
}

/** Decodes the entities Elasticsearch's HTML encoder writes, so the text renders as text. */
const decodeEntities = (text: string) =>
  text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&#x2F;/g, '/')
    .replace(/&amp;/g, '&');

/**
 * Splits an escaped highlight ("<mark>Budg</mark>et &amp; plan") into plain text parts and marked parts. Only
 * `<mark>` is treated as markup; anything else that looks like a tag stays text. Never render the input as HTML.
 */
export function splitHighlight(value: string): HighlightPart[] {
  const parts: HighlightPart[] = [];
  let rest = value;
  while (rest.length > 0) {
    const open = rest.indexOf(MARK_OPEN);
    if (open === -1) {
      parts.push({ text: decodeEntities(rest), marked: false });
      break;
    }
    const close = rest.indexOf(MARK_CLOSE, open + MARK_OPEN.length);
    if (close === -1) {
      parts.push({ text: decodeEntities(rest), marked: false });
      break;
    }
    if (open > 0) parts.push({ text: decodeEntities(rest.slice(0, open)), marked: false });
    parts.push({ text: decodeEntities(rest.slice(open + MARK_OPEN.length, close)), marked: true });
    rest = rest.slice(close + MARK_CLOSE.length);
  }
  return parts.filter((part) => part.text.length > 0);
}

/** The text without marks, for `aria-label`s and titles. */
export const plainHighlight = (value: string) =>
  splitHighlight(value)
    .map((part) => part.text)
    .join('');
