import { openDB } from 'idb';

const DB_NAME = 'pdfStorage';
const STORE_NAME = 'pdfFiles';

/** The cached PDF bytes. Annotations are not cached: the server's rows are loaded on every open. */
type StoredPDFData = {
  id: string;
  file: Blob;
  fileName: string;
};

export const initDB = async () => {
  return await openDB(DB_NAME, 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    },
  });
};

export const savePDF = async (id: string, file: Blob, fileName: string) => {
  const db = await initDB();
  const data: StoredPDFData = { id, file, fileName };
  await db.put(STORE_NAME, data, id);
};

export const getPDF = async (id: string): Promise<StoredPDFData | undefined> => {
  const db = await initDB();
  return db.get(STORE_NAME, id);
};
export const deletePDF = async (id: string): Promise<void> => {
  try {
    const db = await initDB();
    await db.delete(STORE_NAME, id);
  } catch (error) {
    console.warn('Delete cached PDF failed:', error);
  }
};
