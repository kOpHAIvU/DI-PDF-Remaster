import { TrashItem } from '~/services/types';

export type PendingDelete = { kind: 'items'; items: TrashItem[] } | { kind: 'empty' } | null;
