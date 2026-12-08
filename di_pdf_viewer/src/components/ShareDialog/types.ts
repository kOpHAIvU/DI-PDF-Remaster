import { ReactNode, RefObject } from 'react';

import { ACCESS, PdfData, SharedLink, SharedUser, UserSummary } from '~/services/types';

export type InviteRole = ACCESS.EDIT | ACCESS.VIEW;

export type GeneralAccess = 'restricted' | 'anyone';

export interface ShareFilePreview {
  /** First-page image; a placeholder shows while it is missing. */
  thumbnailUrl?: string | null;
  /** Shown as "{{count}} pages" when known. */
  pageCount?: number;
}

export interface ShareDialogProps {
  file: PdfData;
  preview?: ShareFilePreview;
  onClose: () => void;
  /** Called after any change saved on the server (sharing settings, people), to refresh what the page shows. */
  onChanged: () => void;
}

export interface ShareState {
  isPublic: boolean;
  links: SharedLink[];
  people: SharedUser[];
  /** People whose role change is in flight. */
  pending: ReadonlySet<string>;
}

export interface FileCardProps {
  fileName: string;
  preview?: ShareFilePreview;
  /** Phones show the dialog as a bottom sheet, which needs its own title element. */
  inDrawer?: boolean;
}

export interface InvitePanelProps {
  fileId: string;
  ownerId: string;
  people: SharedUser[];
  /** Resolves with the people who could not be invited (they stay as chips). */
  onInvite: (users: UserSummary[], role: InviteRole) => Promise<UserSummary[]>;
}

export interface PeopleSearchProps {
  fileId: string;
  ownerId: string;
  people: SharedUser[];
  chips: UserSummary[];
  onAdd: (user: UserSummary) => void;
  onRemoveChip: (userId: string) => void;
  inputRef: RefObject<HTMLInputElement | null>;
}

export interface PeopleListProps {
  ownerId: string;
  isPublic: boolean;
  people: SharedUser[];
  pending: ReadonlySet<string>;
  onRoleChange: (userId: string, role: InviteRole, name: string) => void;
  onRemove: (userId: string, name: string) => void;
}

export interface PersonRowProps {
  userId: string;
  trailing: ReactNode;
}

export interface RolePillProps {
  person: SharedUser;
  name: string;
  isPending: boolean;
  onRoleChange: (role: InviteRole) => void;
  onRemove: () => void;
}

export interface GeneralAccessProps {
  value: GeneralAccess;
  onChange: (value: GeneralAccess) => void;
}

export interface LinkCardProps {
  fileId: string;
  links: SharedLink[];
}

export interface RestrictDialogProps {
  open: boolean;
  peopleCount: number;
  onCancel: () => void;
  onConfirm: () => void;
}
