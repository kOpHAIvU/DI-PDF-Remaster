import type { estypes } from '@elastic/elasticsearch';

export const ELASTICSEARCH_CLIENT = 'ELASTICSEARCH_CLIENT';

/** Default alias every query goes through; a mapping change is a new index + reindex + alias swap. */
export const DEFAULT_INDEX_ALIAS = 'di_pdf_files';

export const INDEX_VERSION = 1;

export const SEARCH_PAGE_SIZE = 20;
export const MAX_SEARCH_RESULTS = 1000;

export const SUGGEST_FILES = 5;
export const SUGGEST_FOLDERS = 3;

export const MAX_QUERY_LENGTH = 200;

export const MAX_PAGE_CHARS = 20_000;
export const MAX_PAGES = 300;
export const EXTRACTION_TIMEOUT_MS = 10_000;

export const HEALTH_INTERVAL_MS = 30_000;

export const SNIPPET_SIZE = 140;

/** Per user per minute (Redis counters). */
export const SEARCH_RATE_LIMIT = 30;
export const SUGGEST_RATE_LIMIT = 120;
export const RATE_LIMIT_WINDOW_SECONDS = 60;
export const RATE_LIMIT_KEY_PREFIX = 'rl:';
export const RATE_LIMITED = 'Too many searches. Try again in a minute.';

export const FALLBACK_LIMIT = 20;

export const REINDEX_BATCH_SIZE = 50;

export const MARK_OPEN = '<mark>';
export const MARK_CLOSE = '</mark>';

/** Elasticsearch index settings (docs/find-and-organize-documents.md, section 6). */
export const INDEX_SETTINGS: estypes.IndicesIndexSettings = {
  number_of_shards: 1,
  analysis: {
    analyzer: {
      // "Ngân sách" and "ngan sach" both match; the original token is kept so exact accents rank higher.
      folded: { type: 'custom', tokenizer: 'standard', filter: ['lowercase', 'folding_keep'] },
      name_prefix: { type: 'custom', tokenizer: 'standard', filter: ['lowercase', 'folding_keep', 'edge_2_20'] },
    },
    filter: {
      folding_keep: { type: 'asciifolding', preserve_original: true },
      edge_2_20: { type: 'edge_ngram', min_gram: 2, max_gram: 20 },
    },
    normalizer: { folded_keyword: { type: 'custom', filter: ['lowercase', 'asciifolding'] } },
  },
};

export const INDEX_MAPPINGS: estypes.MappingTypeMapping = {
  dynamic: 'strict',
  properties: {
    fileId: { type: 'keyword' },
    fileName: {
      type: 'text',
      analyzer: 'folded',
      fields: {
        prefix: { type: 'text', analyzer: 'name_prefix', search_analyzer: 'folded' },
        sort: { type: 'keyword', normalizer: 'folded_keyword' },
      },
    },
    ownerId: { type: 'keyword' },
    ownerName: { type: 'text', analyzer: 'folded' },
    readerIds: { type: 'keyword' },
    starredBy: { type: 'keyword' },
    folderId: { type: 'keyword' },
    folderPath: { type: 'keyword' },
    folderNames: { type: 'text', analyzer: 'folded' },
    tags: { type: 'keyword', normalizer: 'folded_keyword' },
    fileSize: { type: 'long' },
    createdAt: { type: 'date' },
    updatedAt: { type: 'date' },
    trashed: { type: 'boolean' },
    textStatus: { type: 'keyword' },
    pages: {
      type: 'nested',
      properties: {
        page: { type: 'integer' },
        text: { type: 'text', analyzer: 'folded', term_vector: 'with_positions_offsets' },
      },
    },
    notes: {
      type: 'nested',
      properties: {
        page: { type: 'integer' },
        author: { type: 'keyword' },
        text: { type: 'text', analyzer: 'folded' },
      },
    },
  },
};
