import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { MERGE_MAX_FILES, MERGE_MIN_FILES } from '~/constants/merge';
import { useTranslation } from '~/hooks/useTranslation';
import { ApiError } from '~/services/apiClient';
import { MERGE_ERROR, PDF_ERROR } from '~/services/constants';
import { pdfService } from '~/services/pdfService';
import { LibraryItem, MergeErrorBody, MergePart } from '~/services/types';
import { formatBytes, isPasswordProtectedPdf, isValidUploadFile, loadPdfJs } from '~/utils/file';
import { checkPageRange } from '~/utils/pageRange';
import { renderPdfThumbnail } from '~/utils/thumbnail';

import { ROW_ERROR_KEYS } from './constants';
import { MergeItem } from './types';

let nextKey = 0;
const newKey = () => {
  nextKey += 1;
  return `merge-${nextKey}`;
};

const fromRow = (row: LibraryItem): MergeItem => ({
  key: newKey(),
  name: row.fileName,
  size: row.fileSize,
  source: 'file',
  fileId: row.fileId,
  thumbnailUrl: row.thumbnailUrl,
  pageCount: null,
  rangeMode: 'all',
  range: '',
  error: null,
});

const stripPdf = (name: string) => name.replace(/\.pdf$/i, '');

async function countPages(file: File) {
  try {
    const pdfjs = await loadPdfJs();
    const document = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
    const count = document.numPages;
    await document.destroy();
    return count;
  } catch {
    return null;
  }
}

/**
 * The Merge dialog's state (docs/design/merge-pdf-spec.md 5.2): rows in output order, page ranges, the name, and
 * the request with its error mapping. A running merge is aborted when the dialog closes.
 */
export function useMergePlan(open: boolean, initialFiles: LibraryItem[], storageLeft: number | null) {
  const { t, i18n } = useTranslation();
  const [items, setItems] = useState<MergeItem[]>([]);
  const [name, setName] = useState('');
  const [nameTouched, setNameTouched] = useState(false);
  const [merging, setMerging] = useState(false);
  const [alert, setAlert] = useState<{ text: string; storage: boolean } | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const abortRef = useRef<AbortController | null>(null);
  const urlsRef = useRef(new Set<string>());

  const revokeAll = () => {
    urlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    urlsRef.current.clear();
  };

  // Each opening starts from the files it was given.
  useEffect(() => {
    if (!open) return undefined;
    setItems(initialFiles.slice(0, MERGE_MAX_FILES).map(fromRow));
    setNameTouched(false);
    setAlert(null);
    setAnnouncement('');
    return () => {
      abortRef.current?.abort();
      revokeAll();
    };
  }, [open, initialFiles]);

  const first = items[0]?.name;
  useEffect(() => {
    if (!nameTouched) setName(first ? t('merge.defaultName', { name: stripPdf(first) }) : '');
  }, [first, nameTouched, t]);

  const update = useCallback(
    (key: string, patch: Partial<MergeItem>) =>
      setItems((current) => current.map((item) => (item.key === key ? { ...item, ...patch } : item))),
    [],
  );

  const addStored = useCallback((rows: LibraryItem[]) => {
    setItems((current) => [...current, ...rows.map(fromRow)].slice(0, MERGE_MAX_FILES));
    setAlert(null);
  }, []);

  const addLocal = useCallback(
    async (files: File[]) => {
      setAlert(null);
      const room = MERGE_MAX_FILES - items.length;
      if (files.length > room)
        setAlert({ text: t('merge.errors.tooMany', { count: MERGE_MAX_FILES }), storage: false });
      for (const file of files.slice(0, Math.max(room, 0))) {
        let error: string | null = null;
        if (!isValidUploadFile(file)) error = t('merge.errors.tooLarge');
        else if (await isPasswordProtectedPdf(file)) error = t('merge.errors.locked');
        const key = newKey();
        setItems((current) => [
          ...current,
          {
            key,
            name: file.name,
            size: file.size,
            source: 'upload',
            file,
            thumbnailUrl: null,
            pageCount: null,
            rangeMode: 'all',
            range: '',
            error,
          },
        ]);
        if (error) continue;
        void countPages(file).then((pageCount) => update(key, { pageCount }));
        void renderPdfThumbnail(file).then((blob) => {
          if (!blob) return;
          const url = URL.createObjectURL(blob);
          urlsRef.current.add(url);
          update(key, { thumbnailUrl: url });
        });
      }
    },
    [items.length, t, update],
  );

  const move = useCallback(
    (key: string, delta: -1 | 1) =>
      setItems((current) => {
        const from = current.findIndex((item) => item.key === key);
        const to = from + delta;
        if (from < 0 || to < 0 || to >= current.length) return current;
        const next = [...current];
        const [moved] = next.splice(from, 1);
        next.splice(to, 0, moved);
        setAnnouncement(t('merge.moved', { name: moved.name, position: to + 1, total: next.length }));
        return next;
      }),
    [t],
  );

  const remove = useCallback((key: string) => {
    setItems((current) => {
      const gone = current.find((item) => item.key === key);
      if (gone?.thumbnailUrl && urlsRef.current.has(gone.thumbnailUrl)) {
        URL.revokeObjectURL(gone.thumbnailUrl);
        urlsRef.current.delete(gone.thumbnailUrl);
      }
      return current.filter((item) => item.key !== key);
    });
    setAlert(null);
  }, []);

  const rangeError = useCallback(
    (item: MergeItem) => {
      if (item.rangeMode !== 'custom' || checkPageRange(item.range, item.pageCount).valid) return null;
      return item.pageCount ? t('merge.errors.range', { count: item.pageCount }) : t('merge.errors.rangeForm');
    },
    [t],
  );

  const setRangeMode = useCallback(
    (key: string, rangeMode: MergeItem['rangeMode']) => update(key, { rangeMode, range: '', error: null }),
    [update],
  );
  const setRange = useCallback((key: string, range: string) => update(key, { range }), [update]);
  const checkRange = useCallback(
    (key: string) =>
      setItems((current) => current.map((item) => (item.key === key ? { ...item, error: rangeError(item) } : item))),
    [rangeError],
  );

  const summary = useMemo(() => {
    const size = items.reduce((sum, item) => sum + item.size, 0);
    let pages: number | null = 0;
    for (const item of items) {
      const counted = item.rangeMode === 'custom' ? checkPageRange(item.range, item.pageCount).pages : item.pageCount;
      pages = pages === null || counted === null ? null : pages + counted;
    }
    return { files: items.length, size, pages };
  }, [items]);

  const canMerge =
    !merging &&
    items.length >= MERGE_MIN_FILES &&
    !!name.trim() &&
    items.every((item) => !item.error && !rangeError(item));

  const submit = useCallback(async () => {
    const checked = items.map((item) => ({ ...item, error: item.error ?? rangeError(item) }));
    if (checked.some((item) => item.error)) {
      setItems(checked);
      return null;
    }
    const uploads: File[] = [];
    const parts: MergePart[] = items.map((item) => {
      const pages = item.rangeMode === 'custom' && item.range.trim() ? item.range.trim() : undefined;
      if (item.source === 'upload' && item.file) {
        uploads.push(item.file);
        return { source: 'upload', index: uploads.length - 1, pages };
      }
      return { source: 'file', fileId: item.fileId ?? '', pages };
    });
    const controller = new AbortController();
    abortRef.current = controller;
    setMerging(true);
    setAlert(null);
    try {
      return await pdfService.merge({ name: name.trim(), parts }, uploads, controller.signal);
    } catch (error) {
      if (controller.signal.aborted) return null;
      const body = (error instanceof ApiError ? error.body : null) as MergeErrorBody | null;
      const message = error instanceof ApiError ? error.message : '';
      const rowKey = body?.part !== undefined ? items[body.part]?.key : undefined;
      if (rowKey && message === MERGE_ERROR.INVALID_RANGE) {
        update(rowKey, {
          pageCount: body?.pageCount ?? null,
          error: t('merge.errors.range', { count: body?.pageCount ?? 0 }),
        });
      } else if (rowKey && ROW_ERROR_KEYS[message]) {
        update(rowKey, { error: t(ROW_ERROR_KEYS[message]) });
      } else if (message === PDF_ERROR.OUT_OF_MEMORY) {
        setAlert({
          text: t('merge.errors.storage', {
            needed: formatBytes(summary.size, i18n.language),
            left: formatBytes(Math.max(storageLeft ?? 0, 0), i18n.language),
          }),
          storage: true,
        });
      } else if (message === MERGE_ERROR.TOO_MANY_PAGES) {
        setAlert({ text: t('merge.errors.tooManyPages'), storage: false });
      } else {
        console.warn('Merge failed:', error);
        setAlert({ text: t('merge.errors.network'), storage: false });
      }
      return null;
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setMerging(false);
    }
  }, [items, name, rangeError, update, t, i18n.language, summary.size, storageLeft]);

  return {
    items,
    name,
    setName: (value: string) => {
      setNameTouched(true);
      setName(value);
    },
    merging,
    alert,
    announcement,
    summary,
    canMerge,
    addStored,
    addLocal,
    move,
    remove,
    setRangeMode,
    setRange,
    checkRange,
    submit,
  };
}
