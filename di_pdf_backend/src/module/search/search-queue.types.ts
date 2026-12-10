/**
 * `file.content`: extract the PDF text and index everything. `file.upsert`: metadata only, keeps the stored text.
 * `file.delete`: drop the document. Messages carry no state: the consumer always reads the file from MongoDB.
 */
export type SearchIndexMessageType = 'file.upsert' | 'file.delete' | 'file.content';

export interface SearchIndexMessage {
  type: SearchIndexMessageType;
  fileId: string;
}
