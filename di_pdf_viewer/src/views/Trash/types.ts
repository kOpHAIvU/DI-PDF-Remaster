import { TrashItem } from '~/services/types';

/** What the confirmation dialog is about to delete forever: some items, or the whole Trash. */
export type PendingDelete = { kind: 'items'; items: TrashItem[] } | { kind: 'empty' } | null;
