import { ACCESS } from '~/services/types';

/** Only Owner and Edit can annotate and save. An allow-list, so an unknown role is read-only. */
export const canEditDocument = (access?: string | null) => access === ACCESS.OWNER || access === ACCESS.EDIT;

export const isOwner = (access?: string | null) => access === ACCESS.OWNER;
