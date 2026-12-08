import { useCallback, useEffect, useMemo, useState } from 'react';

import { RecentDocument } from '~/services/types';

/** Which Recent files are selected for a bulk action. Selection mode is on while at least one is selected. */
export function useDocumentSelection(rows: RecentDocument[]) {
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(() => new Set());

  // Only rows still in the list count (a file may disappear after a reload).
  const selectedRows = useMemo(() => rows.filter((row) => selectedIds.has(row.fileId)), [rows, selectedIds]);

  const toggle = useCallback((fileId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(fileId)) next.delete(fileId);
      else next.add(fileId);
      return next;
    });
  }, []);

  /** Selects every loaded row, or clears them when they are all selected already. */
  const toggleAll = useCallback(() => {
    setSelectedIds((prev) =>
      rows.length > 0 && rows.every((row) => prev.has(row.fileId)) ? new Set() : new Set(rows.map((r) => r.fileId)),
    );
  }, [rows]);

  const clear = useCallback(() => setSelectedIds(new Set()), []);

  const isSelecting = selectedRows.length > 0;

  // Escape leaves selection mode, unless a dialog or menu is open (it closes that instead).
  useEffect(() => {
    if (!isSelecting) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"], [role="menu"]')) return;
      clear();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSelecting, clear]);

  const allSelected = rows.length > 0 && selectedRows.length === rows.length;
  let allState: boolean | 'indeterminate' = false;
  if (allSelected) allState = true;
  else if (selectedRows.length > 0) allState = 'indeterminate';

  return {
    selectedRows,
    isSelecting,
    isSelected: (fileId: string) => selectedIds.has(fileId),
    allState,
    toggle,
    toggleAll,
    clear,
  };
}
