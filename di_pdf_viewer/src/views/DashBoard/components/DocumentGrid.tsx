import { Card, Skeleton } from '@vulh/dsys';

import { SKELETON_CARDS } from './constants';
import { DocumentCard } from './DocumentCard';
import { DocumentGridProps } from './types';

function SkeletonCards() {
  return (
    <>
      {Array.from({ length: SKELETON_CARDS }, (_, index) => (
        <li key={index} aria-hidden="true">
          <Card className="gap-0 overflow-hidden py-0">
            <div className="flex h-32 items-center justify-center border-b bg-muted sm:h-43">
              <Skeleton className="h-[calc(100%-1.5rem)] w-3/5 max-w-26 rounded-xs" />
            </div>
            <div className="flex flex-col gap-2 p-3">
              <Skeleton className="h-4 w-4/5" />
              <Skeleton className="h-3 w-1/2" />
              <div className="mt-1 flex justify-between">
                <Skeleton className="h-5 w-18 rounded-full" />
                <Skeleton className="h-5 w-16" />
              </div>
            </div>
          </Card>
        </li>
      ))}
    </>
  );
}

/** Cards with a first-page preview: 2 columns on phones, then as many 220 px+ columns as fit. */
export function DocumentGrid({ rows, isLoading, isSelecting, isSelected, ...actions }: DocumentGridProps) {
  return (
    <ul
      className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(220px,1fr))] sm:gap-4"
      aria-busy={isLoading}
    >
      {rows.map((row) => (
        <li key={row.fileId} className="min-w-0">
          <DocumentCard row={row} isSelecting={isSelecting} isSelected={isSelected(row.fileId)} {...actions} />
        </li>
      ))}
      {isLoading && rows.length === 0 && <SkeletonCards />}
    </ul>
  );
}
