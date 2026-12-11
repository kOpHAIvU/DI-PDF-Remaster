import { useCallback, useMemo } from 'react';

import { LIST_PAGE_SIZE } from '~/constants/organize';
import { ListQuery, ListSort, ModifiedWindow, OwnerFilter, SortOrder } from '~/services/types';

import { useSearchParamsState } from './useSearchParamsState';

const SORTS: ListSort[] = ['name', 'opened', 'size', 'added', 'modified'];
const MODIFIED: ModifiedWindow[] = ['7d', '30d', '1y'];
const OWNERS: OwnerFilter[] = ['any', 'me', 'others'];

/** Sort and filter chips of a list page, kept in the URL so reload and Back keep them. */
export function useListOptions(defaultSort: ListSort = 'opened') {
  const [params, setParams] = useSearchParamsState();
  const sortParam = params.get('sort') as ListSort | null;
  const sort = sortParam && SORTS.includes(sortParam) ? sortParam : defaultSort;
  const orderParam = params.get('order');
  // Names read A→Z by default, everything else newest or largest first.
  const defaultOrder: SortOrder = sort === 'name' ? 'asc' : 'desc';
  const order: SortOrder = orderParam === 'asc' || orderParam === 'desc' ? orderParam : defaultOrder;
  const modifiedParam = params.get('modified') as ModifiedWindow | null;
  const modified = modifiedParam && MODIFIED.includes(modifiedParam) ? modifiedParam : undefined;
  const ownerParam = params.get('owner') as OwnerFilter | null;
  const owner = ownerParam && OWNERS.includes(ownerParam) ? ownerParam : undefined;

  const query = useCallback(
    (page: number): ListQuery => ({ page, limit: LIST_PAGE_SIZE, sort, order, modified, owner }),
    [sort, order, modified, owner],
  );
  const key = useMemo(() => [sort, order, modified, owner].join(':'), [sort, order, modified, owner]);

  return {
    sort,
    order,
    modified,
    owner,
    query,
    key,
    setSort: (next: ListSort, nextOrder: SortOrder) => setParams({ sort: next, order: nextOrder }),
    setModified: (next: ModifiedWindow | undefined) => setParams({ modified: next }),
    setOwner: (next: OwnerFilter | undefined) => setParams({ owner: next === 'any' ? undefined : next }),
  };
}
