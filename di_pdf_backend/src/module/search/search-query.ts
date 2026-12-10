import {
  MARK_CLOSE,
  MARK_OPEN,
  MAX_SEARCH_RESULTS,
  SEARCH_PAGE_SIZE,
  SNIPPET_SIZE,
  SUGGEST_FILES,
} from './search.constants';
import { SearchCursor, SearchIn, SearchOptions } from './search.types';
import { MODIFIED_WINDOW_DAYS } from '../library/library.constants';

/**
 * Builds every Elasticsearch request. The browser never sends a query: user input only ever goes into `match` /
 * `multi_match` values (never `query_string`), and every request carries the access filter below.
 */

/** Always applied: only files the caller can read, never files in Trash. */
export const accessFilter = (userId: string) => [{ term: { readerIds: userId } }, { term: { trashed: false } }];

const HIGHLIGHT = { pre_tags: [MARK_OPEN], post_tags: [MARK_CLOSE], encoder: 'html' as const };

/** The three ways a file can match, by name of the "Search in" option. */
export function matchClauses(q: string): Record<SearchIn, object[]> {
  return {
    name: [
      {
        multi_match: {
          query: q,
          fields: ['fileName^5', 'fileName.prefix^2', 'folderNames', 'ownerName'],
          fuzziness: 'AUTO',
          prefix_length: 1,
        },
      },
      { match_phrase: { fileName: { query: q, boost: 10 } } },
    ],
    text: [
      {
        nested: {
          path: 'pages',
          score_mode: 'max',
          query: { match: { 'pages.text': { query: q, operator: 'and', fuzziness: 'AUTO' } } },
          inner_hits: {
            size: 2,
            _source: false,
            docvalue_fields: ['pages.page'],
            highlight: {
              ...HIGHLIGHT,
              fields: { 'pages.text': { fragment_size: SNIPPET_SIZE, number_of_fragments: 1 } },
            },
          },
        },
      },
    ],
    notes: [
      {
        nested: {
          path: 'notes',
          score_mode: 'max',
          query: { match: { 'notes.text': { query: q, fuzziness: 'AUTO' } } },
          inner_hits: {
            size: 1,
            _source: false,
            docvalue_fields: ['notes.page', 'notes.author'],
            highlight: {
              ...HIGHLIGHT,
              fields: { 'notes.text': { number_of_fragments: 1, fragment_size: SNIPPET_SIZE } },
            },
          },
        },
      },
    ],
  };
}

/** Owner, location, date and starred filters (they narrow the counts too). */
export function optionFilters(userId: string, options: SearchOptions) {
  const filters: object[] = [];
  if (options.folderId) filters.push({ term: { folderPath: options.folderId } });
  const days = options.modified ? MODIFIED_WINDOW_DAYS[options.modified] : undefined;
  if (days) filters.push({ range: { updatedAt: { gte: `now-${days}d/d` } } });
  if (options.starred) filters.push({ term: { starredBy: userId } });
  return filters;
}

export function ownerFilter(userId: string, owner: SearchOptions['owner']) {
  if (owner === 'me') return [{ term: { ownerId: userId } }];
  if (owner === 'others') return [{ bool: { must_not: [{ term: { ownerId: userId } }] } }];
  return [];
}

export function sortFor(options: SearchOptions) {
  if (options.sort === 'modified') return [{ updatedAt: 'desc' }, { fileId: 'asc' }];
  if (options.sort === 'name') return [{ 'fileName.sort': 'asc' }, { fileId: 'asc' }];
  return [{ _score: 'desc' }, { fileId: 'asc' }];
}

/**
 * `GET /search`. All three kinds of match score the hit; the "Search in" choice and the owner filter go in
 * `post_filter`, so the tab and owner counts stay the same whichever is selected.
 */
export function buildSearchRequest(index: string, userId: string, options: SearchOptions) {
  const clauses = matchClauses(options.q);
  const selected = options.in.flatMap((kind) => clauses[kind]);
  const seen = options.cursor?.seen ?? 0;

  return {
    index,
    size: Math.max(0, Math.min(SEARCH_PAGE_SIZE, MAX_SEARCH_RESULTS - seen)),
    track_total_hits: MAX_SEARCH_RESULTS,
    _source: ['fileId', 'textStatus'],
    query: {
      function_score: {
        query: {
          bool: {
            filter: [...accessFilter(userId), ...optionFilters(userId, options)],
            should: [...clauses.name, ...clauses.text, ...clauses.notes],
            minimum_should_match: 1,
          },
        },
        functions: [
          { filter: { term: { starredBy: userId } }, weight: 1.3 },
          { gauss: { updatedAt: { origin: 'now', scale: '60d', decay: 0.7 } } },
        ],
        boost_mode: 'multiply',
      },
    },
    post_filter: {
      bool: {
        filter: ownerFilter(userId, options.owner),
        should: selected.map(withoutInnerHits),
        minimum_should_match: 1,
      },
    },
    highlight: { ...HIGHLIGHT, fields: { fileName: { number_of_fragments: 0 } } },
    aggs: {
      names: { filter: { bool: { should: clauses.name, filter: ownerFilter(userId, options.owner) } } },
      text: {
        filter: { bool: { should: clauses.text.map(withoutInnerHits), filter: ownerFilter(userId, options.owner) } },
      },
      notes: {
        filter: { bool: { should: clauses.notes.map(withoutInnerHits), filter: ownerFilter(userId, options.owner) } },
      },
      owner_me: { filter: { bool: { should: selected.map(withoutInnerHits), filter: ownerFilter(userId, 'me') } } },
      owner_others: {
        filter: { bool: { should: selected.map(withoutInnerHits), filter: ownerFilter(userId, 'others') } },
      },
    },
    sort: sortFor(options),
    ...(options.cursor ? { search_after: options.cursor.after } : {}),
  };
}

/** Aggregations can't carry `inner_hits`. */
function withoutInnerHits(clause: object): object {
  const nested = (clause as { nested?: Record<string, unknown> }).nested;
  if (!nested) return clause;
  const { inner_hits: _innerHits, ...rest } = nested;
  return { nested: rest };
}

/** "Did you mean": term suggestions on file names and PDF text, asked only when nothing matched. */
export function buildDidYouMeanRequest(index: string, userId: string, q: string) {
  return {
    index,
    size: 0,
    query: { bool: { filter: accessFilter(userId) } },
    suggest: {
      text: q,
      names: { term: { field: 'fileName', suggest_mode: 'popular' as const, min_word_length: 3 } },
      body: { term: { field: 'pages.text', suggest_mode: 'popular' as const, min_word_length: 3 } },
    },
  };
}

/** `GET /search/suggest`: name prefixes only, a few fields, fast. */
export function buildSuggestRequest(index: string, userId: string, q: string) {
  return {
    index,
    size: SUGGEST_FILES,
    _source: ['fileId', 'fileName', 'ownerId', 'ownerName', 'folderPath'],
    query: {
      bool: {
        filter: accessFilter(userId),
        must: [{ match: { 'fileName.prefix': { query: q, operator: 'and' } } }],
        should: [{ match_phrase_prefix: { fileName: { query: q } } }],
      },
    },
    highlight: { ...HIGHLIGHT, fields: { 'fileName.prefix': { number_of_fragments: 0 } } },
  };
}

export const encodeCursor = (cursor: SearchCursor) => Buffer.from(JSON.stringify(cursor)).toString('base64url');

/** A cursor the client sent back, or null when it is missing or not one of ours. */
export function decodeCursor(value: string | undefined): SearchCursor | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(Buffer.from(value, 'base64url').toString('utf8')) as SearchCursor;
    if (!Array.isArray(parsed.after) || typeof parsed.seen !== 'number') return null;
    if (!parsed.after.every((part) => typeof part === 'string' || typeof part === 'number')) return null;
    return parsed;
  } catch {
    return null;
  }
}

export const escapeHtml = (text: string) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Folds Vietnamese (and other) accents away: "Ngân sách" → "ngan sach". `đ` has no decomposition, so it is mapped. */
export const foldAccents = (text: string) =>
  text.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

/**
 * `name` HTML-escaped with `<mark>` around the first accent-insensitive match of `q`, for the Mongo fallback and
 * folder suggestions. Null when it doesn't contain `q`.
 */
export function markName(name: string, q: string): string | null {
  const folded = foldAccents(name);
  const needle = foldAccents(q.trim());
  // Folding keeps one character per character here (accents are combining marks), so indexes line up.
  const index = needle && folded.length === name.length ? folded.indexOf(needle) : -1;
  if (index === -1) return null;
  return (
    escapeHtml(name.slice(0, index)) +
    MARK_OPEN +
    escapeHtml(name.slice(index, index + needle.length)) +
    MARK_CLOSE +
    escapeHtml(name.slice(index + needle.length))
  );
}
