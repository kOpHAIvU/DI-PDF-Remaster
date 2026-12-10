/** Pause before a failed index message goes back on the queue, so a down Elasticsearch isn't hammered. */
export const RETRY_DELAY_MS = 5_000;
