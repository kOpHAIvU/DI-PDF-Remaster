/** `GET /user/storage`: bytes used by the caller's uploads and the quota. */
export interface StorageUsage {
  used: number;
  limit: number;
}
