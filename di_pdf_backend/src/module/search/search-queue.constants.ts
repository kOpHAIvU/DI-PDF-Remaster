/** Injection token of the RabbitMQ client that publishes index messages. */
export const SEARCH_QUEUE_CLIENT = 'SEARCH_QUEUE_CLIENT';

/** Durable queue the search index consumer reads (docs/find-and-organize-documents.md, section 6). */
export const SEARCH_INDEX_QUEUE = 'search_index';

/** Event pattern of an index message. */
export const SEARCH_INDEX_PATTERN = 'search.index';

/** Annotation saves re-index a file at most once per this many seconds. */
export const NOTES_DEBOUNCE_SECONDS = 30;

export const NOTES_DEBOUNCE_KEY_PREFIX = 'search:notes:';

export const DEFAULT_RABBITMQ_URL = 'amqp://localhost:5672';
