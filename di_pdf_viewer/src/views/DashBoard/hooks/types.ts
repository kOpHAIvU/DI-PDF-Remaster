/** i18n keys of a bulk action's toasts. */
export interface BulkToastKeys {
  /** One file, done. */
  one: string;
  /** Several, all done (`count`). */
  many: string;
  /** Several, some done (`done`, `count`). */
  partial: string;
  /** Nothing done. */
  failed: string;
}
